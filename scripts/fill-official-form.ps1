param(
  [Parameter(Mandatory = $true)][string]$Payload
)

$ErrorActionPreference = "Stop"
$log = Join-Path $env:TEMP "pds-fill-error.txt"
$data = Get-Content -Raw -Encoding UTF8 $Payload | ConvertFrom-Json

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$marginZip = "$($data.template).margins"
if (Test-Path $marginZip) { Remove-Item $marginZip -Force }
$sourceZip = [System.IO.Compression.ZipFile]::OpenRead([string]$data.template)
$destZip = [System.IO.Compression.ZipFile]::Open($marginZip, [System.IO.Compression.ZipArchiveMode]::Create)
foreach ($entry in $sourceZip.Entries) {
  $created = $destZip.CreateEntry($entry.FullName, [System.IO.Compression.CompressionLevel]::Optimal)
  $inputStream = $entry.Open()
  $outputStream = $created.Open()
  if ($entry.FullName -like "xl/worksheets/*.xml") {
    $reader = New-Object System.IO.StreamReader($inputStream, [System.Text.Encoding]::UTF8)
    $xml = $reader.ReadToEnd()
    $reader.Dispose()
    $xml = [regex]::Replace($xml, '<pageMargins\b[^>]*/>', '<pageMargins left="0" right="0" top="0" bottom="0" header="0" footer="0"/>')
    $xml = [regex]::Replace($xml, '<pageSetUpPr\b[^>]*/>', '<pageSetUpPr fitToPage="1"/>')
    if ($xml -notmatch '<pageSetUpPr\b') {
      $xml = [regex]::Replace($xml, '<sheetPr\b([^>]*)/>', '<sheetPr$1><pageSetUpPr fitToPage="1"/></sheetPr>', 1)
    }
    $pageSetup = {
      param($match)
      $body = $match.Groups[1].Value
      $body = [regex]::Replace($body, '\bpaperSize="[^"]*"', 'paperSize="14"')
      if ($body -notmatch '\bpaperSize=') { $body += ' paperSize="14"' }
      $body = [regex]::Replace($body, '\s+scale="[^"]*"', '')
      $body = [regex]::Replace($body, '\bfitToWidth="[^"]*"', 'fitToWidth="1"')
      if ($body -notmatch '\bfitToWidth=') { $body += ' fitToWidth="1"' }
      $body = [regex]::Replace($body, '\bfitToHeight="[^"]*"', 'fitToHeight="1"')
      if ($body -notmatch '\bfitToHeight=') { $body += ' fitToHeight="1"' }
      if ($body -notmatch '\borientation=') { $body += ' orientation="portrait"' }
      return "<pageSetup$body/>"
    }
    $xml = [regex]::Replace($xml, '<pageSetup\b([^>]*?)/>', [System.Text.RegularExpressions.MatchEvaluator]$pageSetup)
    $writer = New-Object System.IO.StreamWriter($outputStream, (New-Object System.Text.UTF8Encoding $false))
    $writer.Write($xml)
    $writer.Dispose()
  } else {
    $inputStream.CopyTo($outputStream)
    $inputStream.Dispose()
    $outputStream.Dispose()
  }
}
$sourceZip.Dispose()
$destZip.Dispose()
Move-Item -Force $marginZip ([string]$data.template)

$excel = $null
try {
  $excel = New-Object -ComObject Excel.Application
  $excel.Visible = $false
  $excel.DisplayAlerts = $false
  $excel.ScreenUpdating = $false
  $excel.EnableEvents = $false
  $excel.AskToUpdateLinks = $false
  "open $(Get-Date -Format o)" | Set-Content -Path $log -Encoding utf8
  $wb = $excel.Workbooks.Open($data.template, 0, $false)
  "opened $(Get-Date -Format o)" | Add-Content -Path $log
  foreach ($item in @($data.cells)) {
    try {
      $sheet = $wb.Worksheets.Item([string]$item.sheet)
      if ($item.merge) {
        $range = $sheet.Range([string]$item.addr)
        $areas = New-Object System.Collections.Generic.List[string]
        foreach ($part in @($range.Cells)) {
          if ($part.MergeCells) {
            $address = [string]$part.MergeArea.Address($false, $false)
            if (-not $areas.Contains($address)) { [void]$areas.Add($address) }
          }
        }
        foreach ($address in $areas) { $sheet.Range($address).UnMerge() | Out-Null }
        $range.Merge() | Out-Null
        $range.HorizontalAlignment = -4108
        $range.VerticalAlignment = -4108
        $range.WrapText = $false
        $banner = [string]$item.text
        if ($banner.Length -gt 0 -and $banner.Substring(0, 1) -match "[=+\-@]") { $banner = "'" + $banner }
        $range.Value2 = $banner
        continue
      }
      $cell = $sheet.Range([string]$item.addr)
      if ($cell.MergeCells) { $cell = $cell.MergeArea.Cells.Item(1, 1) }
      if ($item.clear) {
        $cell.ClearContents() | Out-Null
        continue
      }
      if ($null -ne $item.PSObject.Properties["bool"]) {
        $cell.Formula = $(if ([System.Convert]::ToBoolean($item.bool)) { "=TRUE()" } else { "=FALSE()" })
        continue
      }
      $text = [string]$item.text
      if ($item.date -and $text -match '^(\d{2})/(\d{2})/(\d{4})$') {
        $cell.Value2 = Get-Date -Year ([int]$Matches[3]) -Month ([int]$Matches[2]) -Day ([int]$Matches[1])
        continue
      }
      if ($text.Length -gt 0 -and $text.Substring(0, 1) -match "[=+\-@]") {
        $text = "'" + $text
      }
      $cell.Value2 = $text
    } catch {
      throw "Could not write $($item.sheet)!$($item.addr): $($_.Exception.Message)"
    }
  }

  if ($data.country) {
    $sheet = $wb.Worksheets.Item("C1")
    $wanted = ([string]$data.country).Trim().ToUpper()
    $found = 0
    for ($row = 12; $row -le 217; $row++) {
      $name = ([string]$sheet.Cells.Item($row, 17).Text).Trim().ToUpper()
      if ($name -eq $wanted) {
        $found = $row - 11
        break
      }
    }
    if ($found -gt 0) { $sheet.Range("J16").Value2 = $found }
  }

  foreach ($name in @($data.hide)) {
    $wb.Worksheets.Item([string]$name).Visible = 0
  }

  if ($data.photo) {
    Add-Type -AssemblyName System.Drawing
    $sheet = $wb.Worksheets.Item("C4")
    $range = $sheet.Range("L58:M64")
    $image = [System.Drawing.Image]::FromFile([string]$data.photo)
    $width = [double]$image.Width
    $height = [double]$image.Height
    $image.Dispose()
    $scale = [Math]::Min(($range.Width - 6) / $width, ($range.Height - 6) / $height)
    $picture = $sheet.Shapes.AddPicture([string]$data.photo, 0, -1, $range.Left, $range.Top, $width * $scale, $height * $scale)
    $picture.Left = $range.Left + (($range.Width - $picture.Width) / 2)
    $picture.Top = $range.Top + (($range.Height - $picture.Height) / 2)
  }

  "export $(Get-Date -Format o)" | Add-Content -Path $log
  if (Test-Path $data.pdf) { Remove-Item -Force $data.pdf }
  $wb.ExportAsFixedFormat(0, [string]$data.pdf)
  if (Test-Path $data.xlsx) { Remove-Item -Force $data.xlsx }
  $wb.SaveAs([string]$data.xlsx, 51)
  $wb.Close($false)
}
catch {
  $_ | Out-File -FilePath $log -Encoding utf8
  throw
}
finally {
  if ($excel) {
    try { $excel.Quit() } catch { "quit $($_.Exception.Message)" | Add-Content -Path $log }
    try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null } catch {}
  }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
}
