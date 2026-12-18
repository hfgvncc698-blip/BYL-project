import { normalizeClientSearchText } from "./clientVisibleMetrics.js";

function firstText(...values) {
  return values.find(value => typeof value === "string" && value.trim())?.trim() || "";
}

export function builderClientLabel(client) {
  const name = [
    firstText(client.prenom, client.firstName),
    firstText(client.nom, client.lastName),
  ].filter(Boolean).join(" ") || firstText(client.fullName, client.displayName, client.name);
  const email = firstText(client.email, client.emailLower);
  if (!name || name.toLowerCase() === email.toLowerCase()) return email;
  return email ? `${name} (${email})` : name;
}

export function builderClientChoices(clients, query) {
  const needle = normalizeClientSearchText(query);
  return clients.map(client => ({ client, label: builderClientLabel(client) }))
    .filter(({ client, label }) => label && (!needle ||
      [label, client.fullName, client.displayName, client.name, client.firstName, client.lastName,
        client.prenom, client.nom].some(value => typeof value === "string" && normalizeClientSearchText(value).includes(needle))));
}
