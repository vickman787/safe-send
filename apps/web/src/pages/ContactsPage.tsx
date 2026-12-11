import { useState } from "react";
import { findLookalike, isValidAddress } from "@safe-send/core";
import { shortAddress } from "../lib/api";
import { parseContactsImport } from "../lib/contacts";
import { loadContacts, removeContact, saveContact, type SavedContact } from "../lib/store";

export function ContactsPage() {
  const [contacts, setContacts] = useState<SavedContact[]>(() => loadContacts());
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [notice, setNotice] = useState("");

  function saveNewContact() {
    setContacts(saveContact({ address, name: name.trim() }));
    setName("");
    setAddress("");
    setWarning("");
    setNotice(`Saved ${name.trim()}.`);
  }

  function onAdd() {
    setError("");
    setWarning("");
    setNotice("");
    if (!name.trim()) {
      setError("Give the contact a name.");
      return;
    }
    if (!isValidAddress(address)) {
      setError("That does not look like a Solana address. Paste the full address.");
      return;
    }
    const match = findLookalike(address, contacts.map((c) => ({ address: c.address, name: c.name, source: "saved" as const })), false);
    if (match && (match.rule === "4+4" || match.rule === "3+3" || match.rule === "prefix-only-5")) {
      setWarning(`This address looks like ${match.trusted.name ?? shortAddress(match.trusted.address)} — first ${match.prefixLen} and last ${match.suffixLen} characters match. Check the full address before saving. If you checked it another way, you can save it anyway.`);
      return;
    }
    saveNewContact();
  }

  function onExport() {
    const blob = new Blob([JSON.stringify(contacts, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "safe-send-contacts.json";
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${contacts.length} contact${contacts.length === 1 ? "" : "s"}.`);
  }

  async function onImport(file: File) {
    setError("");
    setNotice("");
    try {
      const result = parseContactsImport(await file.text(), loadContacts());
      let list = loadContacts();
      for (const c of result.contacts) list = saveContact(c);
      setContacts(list);
      const parts = [`Imported ${result.imported} contact${result.imported === 1 ? "" : "s"}`];
      if (result.skipped > 0) parts.push(`skipped ${result.skipped} row${result.skipped === 1 ? "" : "s"} (no name, bad address, or duplicate)`);
      if (result.flagged.length > 0) {
        parts.push(`flagged ${result.flagged.length}: ${result.flagged.map((f) => `${f.name} looks like ${f.resembles}`).join("; ")}`);
      }
      setNotice(`${parts.join(". ")}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file could not be read as contacts.");
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.02em", margin: "8px 0" }}>Contacts</h1>
      <p style={{ color: "var(--text-2)" }}>People you have paid and trust. Checks compare every new address with this list. Contacts stay in your browser only.</p>

      <div className="card" style={{ padding: 20, marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>Add contact</h2>
        <div className="form-grid">
          <div>
            <label htmlFor="contact-name">Name</label>
            <input id="contact-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada's Shop" />
          </div>
          <div>
            <label htmlFor="contact-address">Address</label>
            <input id="contact-address" className="input mono" value={address} onChange={(e) => setAddress(e.target.value.trim())} placeholder="Paste the full address" />
          </div>
        </div>
        {warning && (
          <div>
            <p role="alert" style={{ color: "var(--warn-text)", fontWeight: 700 }}>{warning}</p>
            <p><button className="btn-ghost btn" type="button" onClick={saveNewContact}>I checked it — save anyway</button></p>
          </div>
        )}
        {error && <p role="alert" style={{ color: "var(--danger)", fontWeight: 700 }}>{error}</p>}
        {notice && <p style={{ color: "var(--green)", fontWeight: 700 }}>{notice}</p>}
        <p><button className="btn btn-primary" type="button" onClick={onAdd}>Add contact</button></p>
      </div>

      {contacts.length === 0 ? (
        <div className="card" style={{ padding: 32, marginTop: 20, textAlign: "center" }}>
          <img src="/mark.svg" alt="" width="48" height="48" style={{ color: "var(--text)", display: "block", margin: "0 auto" }} />
          <p style={{ fontWeight: 700 }}>No contacts yet.</p>
          <p style={{ color: "var(--muted)" }}>Add someone you pay above, save a recipient after a passed check, or import a contacts file below. Checks compare every new address with this list.</p>
        </div>
      ) : (
        <div className="table-wrap card" style={{ marginTop: 20 }}>
          <table>
            <thead><tr><th>Name</th><th>Address</th><th>Last paid</th><th></th></tr></thead>
            <tbody>
              {contacts.map((c) => (
                <tr key={c.address}>
                  <td><strong>{c.name}</strong></td>
                  <td><span className="addr">{c.address}</span></td>
                  <td>{c.lastPaidAt ? c.lastPaidAt.slice(0, 10) : "—"}</td>
                  <td><button className="btn-ghost btn" type="button" onClick={() => setContacts(removeContact(c.address))}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
        <button className="btn-ghost btn" type="button" onClick={onExport}>Export contacts (JSON)</button>
        <label className="btn btn-ghost" style={{ cursor: "pointer" }}>
          Import contacts (JSON)
          <input type="file" accept="application/json" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); }} />
        </label>
      </div>
    </div>
  );
}
