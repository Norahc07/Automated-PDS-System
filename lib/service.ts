import { coercePds } from "@/lib/coerce";
import { manilaDateISO, manilaYear, nowIso } from "@/lib/dates";
import { emptyPds, normName } from "@/lib/defaults";
import { HttpError } from "@/lib/http";
import { mutate, read } from "@/lib/store";
import type { Client, Database, IntakeMode, PdsData, PdsRecord, QueueTicket, TicketStatus } from "@/lib/types";
import { sortPds } from "@/lib/sort";
import { validateReady } from "@/lib/validate";

const STATUSES: TicketStatus[] = ["IN_PROGRESS", "WAITING_REVIEW", "VERIFYING", "READY_TO_PRINT", "COMPLETED"];

function latestRecord(db: Database, clientId: string) {
  return db.records
    .filter((record) => record.clientId === clientId)
    .sort((a, b) => b.version - a.version || b.updatedAt.localeCompare(a.updatedAt))[0];
}

function findClient(db: Database, input: { firstName?: string; surname?: string; dateOfBirth?: string; referenceCode?: string; clientId?: string }) {
  if (input.clientId) return db.clients.find((client) => client.id === input.clientId) || null;
  if (input.referenceCode) {
    const code = input.referenceCode.trim().toUpperCase();
    return db.clients.find((client) => client.referenceCode.toUpperCase() === code) || null;
  }
  const surname = normName(input.surname || "");
  const firstName = normName(input.firstName || "");
  const dateOfBirth = (input.dateOfBirth || "").trim();
  if (!surname || !firstName || !dateOfBirth) return null;
  return db.clients.find((client) => client.surname === surname && client.firstName === firstName && client.dateOfBirth === dateOfBirth) || null;
}

function nextReference(db: Database) {
  const year = manilaYear();
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const code = `PDS-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!db.clients.some((client) => client.referenceCode === code)) return code;
  }
  return `PDS-${year}-${Date.now().toString().slice(-6)}`;
}

function nextTicketNumber(db: Database, mode: IntakeMode) {
  const prefix = mode === "ASSISTED" ? "A" : mode === "UPDATE" ? "U" : "S";
  db.counters[prefix] += 1;
  return `${prefix}-${String(db.counters[prefix]).padStart(3, "0")}`;
}

function makeClient(db: Database, data: PdsData, consentAt: string | null): Client {
  const now = nowIso();
  return {
    id: crypto.randomUUID(),
    referenceCode: nextReference(db),
    firstName: normName(data.personal.firstName),
    surname: normName(data.personal.surname),
    middleName: normName(data.personal.middleName),
    nameExtension: normName(data.personal.nameExtension),
    dateOfBirth: data.personal.dateOfBirth,
    mobileNumber: data.personal.mobile.trim(),
    privacyConsentAt: consentAt,
    createdAt: now,
    updatedAt: now,
  };
}

function bundle(db: Database, ticket: QueueTicket) {
  const client = ticket.clientId ? db.clients.find((item) => item.id === ticket.clientId) || null : null;
  const record = ticket.pdsRecordId ? db.records.find((item) => item.id === ticket.pdsRecordId) || null : null;
  return { ticket, client, record };
}

export function createTicket(input: { intakeMode?: IntakeMode; consent?: boolean }, staff: boolean) {
  return mutate((db) => {
    if (!input.consent) throw new HttpError(400, "Data privacy consent is required.");
    const mode = input.intakeMode || "SELF_SERVICE";
    if (mode === "UPDATE") throw new HttpError(400, "Use the returning-client lookup to start an update.");
    if (mode === "ASSISTED" && !staff) throw new HttpError(403, "Staff authentication is required.");
    const now = nowIso();
    const ticket: QueueTicket = {
      id: crypto.randomUUID(),
      ticketNumber: nextTicketNumber(db, mode),
      intakeMode: mode,
      status: "IN_PROGRESS",
      clientId: null,
      pdsRecordId: null,
      assignedStaffId: staff ? "counter" : null,
      consentAt: now,
      createdAt: now,
      completedAt: null,
    };
    db.tickets.push(ticket);
    return { ticket };
  });
}

export function getTicket(id: string) {
  return read((db) => {
    const ticket = db.tickets.find((item) => item.id === id);
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    return bundle(db, ticket);
  });
}

export function ensureBundle(snapshot: unknown, staff: boolean) {
  return mutate((db) => {
    if (!staff) throw new HttpError(403, "Staff authentication is required.");
    const body = snapshot as { ticket?: QueueTicket; client?: Client | null; record?: PdsRecord | null };
    if (!body?.ticket?.id || !body.ticket.ticketNumber) throw new HttpError(400, "The saved PDS is missing.");
    if (body.client?.id && !db.clients.some((item) => item.id === body.client?.id)) db.clients.push(body.client);
    if (body.record?.id && !db.records.some((item) => item.id === body.record?.id)) db.records.push(body.record);
    if (!db.tickets.some((item) => item.id === body.ticket?.id)) db.tickets.push(body.ticket);
    const ticket = db.tickets.find((item) => item.id === body.ticket?.id);
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    return bundle(db, ticket);
  });
}

export function listTickets() {
  return read((db) =>
    [...db.tickets]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((ticket) => {
        const client = ticket.clientId ? db.clients.find((item) => item.id === ticket.clientId) : undefined;
        const record = ticket.pdsRecordId ? db.records.find((item) => item.id === ticket.pdsRecordId) : undefined;
        const personal = record?.data.personal;
        return {
          id: ticket.id,
          ticketNumber: ticket.ticketNumber,
          intakeMode: ticket.intakeMode,
          status: ticket.status,
          createdAt: ticket.createdAt,
          completedAt: ticket.completedAt,
          clientId: ticket.clientId,
          pdsRecordId: ticket.pdsRecordId,
          referenceCode: client?.referenceCode || "",
          surname: client?.surname || personal?.surname || "",
          firstName: client?.firstName || personal?.firstName || "",
          updatedAt: record?.updatedAt || ticket.createdAt,
        };
      }),
  );
}

export function saveDraft(ticketId: string, raw: unknown, staff: boolean) {
  return mutate((db) => {
    const ticket = db.tickets.find((item) => item.id === ticketId);
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    if (!staff && ticket.status !== "IN_PROGRESS") {
      throw new HttpError(403, "This ticket is already with the counter. Ask staff to edit it.");
    }
    const data = coercePds(raw);
    const surname = normName(data.personal.surname);
    const firstName = normName(data.personal.firstName);
    const dateOfBirth = data.personal.dateOfBirth.trim();
    let client = ticket.clientId ? db.clients.find((item) => item.id === ticket.clientId) || null : null;
    if (surname && firstName && dateOfBirth) {
      const match = db.clients.find((item) => item.surname === surname && item.firstName === firstName && item.dateOfBirth === dateOfBirth);
      if (match && (!client || client.id !== match.id) && ticket.intakeMode !== "UPDATE") {
        throw new HttpError(409, "A PDS already exists for this name and birthdate.", {
          referenceCode: match.referenceCode,
          clientId: match.id,
        });
      }
      if (!client) {
        client = match && ticket.intakeMode === "UPDATE" ? match : makeClient(db, data, ticket.consentAt);
        if (!match) db.clients.push(client);
        ticket.clientId = client.id;
      } else {
        if (match && match.id !== client.id) {
          throw new HttpError(409, "Another client already uses this name and birthdate.", {
            referenceCode: match.referenceCode,
            clientId: match.id,
          });
        }
        client.surname = surname;
        client.firstName = firstName;
        client.dateOfBirth = dateOfBirth;
        client.middleName = normName(data.personal.middleName);
        client.nameExtension = normName(data.personal.nameExtension);
        client.mobileNumber = data.personal.mobile.trim();
        client.updatedAt = nowIso();
        if (!client.privacyConsentAt) client.privacyConsentAt = ticket.consentAt;
      }
    }
    const now = nowIso();
    let record = ticket.pdsRecordId ? db.records.find((item) => item.id === ticket.pdsRecordId) || null : null;
    if (!record) {
      record = {
        id: crypto.randomUUID(),
        clientId: client?.id || "",
        version: 1,
        formRevision: "CS_212_REV_2026",
        data,
        createdAt: now,
        updatedAt: now,
      };
      db.records.push(record);
      ticket.pdsRecordId = record.id;
    } else {
      record.data = data;
      record.updatedAt = now;
      if (client) record.clientId = client.id;
    }
    return bundle(db, ticket);
  });
}

function assertReady(record: PdsRecord) {
  const check = validateReady(record.data);
  if (check.errors.length) {
    throw new HttpError(400, "The form still needs attention.", { errors: check.errors, warnings: check.warnings });
  }
  record.data = sortPds(record.data);
  record.updatedAt = nowIso();
}

export function submitTicket(ticketId: string) {
  return mutate((db) => {
    const ticket = db.tickets.find((item) => item.id === ticketId);
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    if (ticket.status !== "IN_PROGRESS") throw new HttpError(400, "This ticket was already submitted.");
    const record = ticket.pdsRecordId ? db.records.find((item) => item.id === ticket.pdsRecordId) : null;
    if (!record) throw new HttpError(400, "The form is still empty.");
    assertReady(record);
    ticket.status = "WAITING_REVIEW";
    return bundle(db, ticket);
  });
}

export function setTicketStatus(ticketId: string, status: TicketStatus) {
  return mutate((db) => {
    if (!STATUSES.includes(status)) throw new HttpError(400, "Unknown queue status.");
    const ticket = db.tickets.find((item) => item.id === ticketId);
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    const record = ticket.pdsRecordId ? db.records.find((item) => item.id === ticket.pdsRecordId) || null : null;
    if ((status === "READY_TO_PRINT" || status === "COMPLETED") && record) assertReady(record);
    if ((status === "READY_TO_PRINT" || status === "COMPLETED") && !record) {
      throw new HttpError(400, "There is no PDS to print yet.");
    }
    ticket.status = status;
    ticket.assignedStaffId = "counter";
    if (status === "COMPLETED") ticket.completedAt = nowIso();
    return bundle(db, ticket);
  });
}

export function discardTicket(ticketId: string, staff: boolean) {
  return mutate((db) => {
    const ticket = db.tickets.find((item) => item.id === ticketId);
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    if (!staff && ticket.status !== "IN_PROGRESS") throw new HttpError(403, "Only staff can discard a ticket that is already in the queue.");
    db.tickets = db.tickets.filter((item) => item.id !== ticket.id);
    if (ticket.pdsRecordId && ticket.status !== "COMPLETED") {
      const record = db.records.find((item) => item.id === ticket.pdsRecordId);
      const stillUsed = db.tickets.some((item) => item.pdsRecordId === ticket.pdsRecordId);
      if (record && !stillUsed) {
        db.records = db.records.filter((item) => item.id !== record.id);
        const siblings = db.records.filter((item) => item.clientId && item.clientId === record.clientId);
        if (record.clientId && siblings.length === 0) {
          db.clients = db.clients.filter((item) => item.id !== record.clientId);
        }
      }
    }
    return { ok: true };
  });
}

export function lookupClient(input: { firstName?: string; surname?: string; dateOfBirth?: string; referenceCode?: string }) {
  return read((db) => {
    const client = findClient(db, input);
    if (!client) throw new HttpError(404, "No PDS matches those details.");
    const record = latestRecord(db, client.id);
    return {
      client: {
        id: client.id,
        referenceCode: client.referenceCode,
        firstName: client.firstName,
        surname: client.surname,
        middleName: client.middleName,
        dateOfBirth: client.dateOfBirth,
      },
      version: record?.version || 0,
      updatedAt: record?.updatedAt || client.updatedAt,
    };
  });
}

export function searchClients(query: string) {
  return read((db) => {
    const needle = query.trim().toUpperCase();
    if (needle.length < 2) return [];
    return db.clients
      .filter((client) =>
        `${client.referenceCode} ${client.surname} ${client.firstName} ${client.middleName}`.toUpperCase().includes(needle),
      )
      .slice(0, 20)
      .map((client) => {
        const record = latestRecord(db, client.id);
        return {
          id: client.id,
          referenceCode: client.referenceCode,
          firstName: client.firstName,
          surname: client.surname,
          dateOfBirth: client.dateOfBirth,
          mobileNumber: client.mobileNumber,
          latestRecordId: record?.id || null,
          version: record?.version || 0,
        };
      });
  });
}

export function startUpdate(input: {
  firstName?: string;
  surname?: string;
  dateOfBirth?: string;
  referenceCode?: string;
  clientId?: string;
  fromTicketId?: string;
  consent?: boolean;
  staff: boolean;
}) {
  return mutate((db) => {
    if (!input.staff && !input.consent) throw new HttpError(400, "Data privacy consent is required.");
    if (input.clientId && !input.staff) throw new HttpError(403, "Staff authentication is required.");
    const client = findClient(db, input);
    if (!client) throw new HttpError(404, "No PDS matches those details.");
    const previous = latestRecord(db, client.id);
    const data = previous ? structuredClone(previous.data) : emptyPds();
    data.dateAccomplished = manilaDateISO();
    data.other.certified = false;
    const now = nowIso();
    const record: PdsRecord = {
      id: crypto.randomUUID(),
      clientId: client.id,
      version: (previous?.version || 0) + 1,
      formRevision: "CS_212_REV_2026",
      data,
      createdAt: now,
      updatedAt: now,
    };
    db.records.push(record);
    const ticket: QueueTicket = {
      id: crypto.randomUUID(),
      ticketNumber: nextTicketNumber(db, "UPDATE"),
      intakeMode: "UPDATE",
      status: "IN_PROGRESS",
      clientId: client.id,
      pdsRecordId: record.id,
      assignedStaffId: input.staff ? "counter" : null,
      consentAt: now,
      createdAt: now,
      completedAt: null,
    };
    if (input.fromTicketId) {
      const old = db.tickets.find((item) => item.id === input.fromTicketId);
      if (old && old.status === "IN_PROGRESS") {
        ticket.consentAt = old.consentAt || now;
        db.tickets = db.tickets.filter((item) => item.id !== old.id);
        if (old.pdsRecordId) {
          const oldRecord = db.records.find((item) => item.id === old.pdsRecordId);
          db.records = db.records.filter((item) => item.id !== old.pdsRecordId);
          if (
            oldRecord?.clientId &&
            oldRecord.clientId !== client.id &&
            !db.records.some((item) => item.clientId === oldRecord.clientId)
          ) {
            db.clients = db.clients.filter((item) => item.id !== oldRecord.clientId);
          }
        }
      }
    }
    db.tickets.push(ticket);
    return bundle(db, ticket);
  });
}

export function purgeClient(clientId: string) {
  return mutate((db) => {
    const client = db.clients.find((item) => item.id === clientId);
    if (!client) throw new HttpError(404, "Client not found.");
    db.records = db.records.filter((item) => item.clientId !== clientId);
    db.tickets = db.tickets.filter((item) => item.clientId !== clientId);
    db.clients = db.clients.filter((item) => item.id !== clientId);
    return { ok: true };
  });
}

export function importFilledPds(data: PdsData) {
  return mutate((db) => {
    const surname = normName(data.personal.surname);
    const firstName = normName(data.personal.firstName);
    const dateOfBirth = data.personal.dateOfBirth.trim();
    if (!surname || !firstName || !dateOfBirth) {
      throw new HttpError(400, "The file needs a surname, first name, and birthdate on sheet C1.");
    }
    data.personal.surname = surname;
    data.personal.firstName = firstName;
    data.personal.dateOfBirth = dateOfBirth;
    if (!data.dateAccomplished) data.dateAccomplished = manilaDateISO();
    const prepared = sortPds(data);
    const now = nowIso();
    const existing = db.clients.find((client) => client.surname === surname && client.firstName === firstName && client.dateOfBirth === dateOfBirth);
    const client = existing || makeClient(db, data, now);
    if (!existing) db.clients.push(client);
    else {
      client.middleName = normName(data.personal.middleName);
      client.nameExtension = normName(data.personal.nameExtension);
      client.mobileNumber = data.personal.mobile.trim();
      client.updatedAt = now;
    }
    const previous = existing ? latestRecord(db, client.id) : undefined;
    const record: PdsRecord = {
      id: crypto.randomUUID(),
      clientId: client.id,
      version: (previous?.version || 0) + 1,
      formRevision: "CS_212_REV_2026",
      data: prepared,
      createdAt: now,
      updatedAt: now,
    };
    db.records.push(record);
    const mode: IntakeMode = existing ? "UPDATE" : "ASSISTED";
    const ticket: QueueTicket = {
      id: crypto.randomUUID(),
      ticketNumber: nextTicketNumber(db, mode),
      intakeMode: mode,
      status: "IN_PROGRESS",
      clientId: client.id,
      pdsRecordId: record.id,
      assignedStaffId: "counter",
      consentAt: client.privacyConsentAt || now,
      createdAt: now,
      completedAt: null,
    };
    db.tickets.push(ticket);
    return bundle(db, ticket);
  });
}

export function getRecord(id: string) {
  return read((db) => {
    const record = db.records.find((item) => item.id === id);
    if (!record) throw new HttpError(404, "Record not found.");
    const client = record.clientId ? db.clients.find((item) => item.id === record.clientId) || null : null;
    const ticket = [...db.tickets].reverse().find((item) => item.pdsRecordId === record.id) || null;
    return { record, client, ticket };
  });
}
