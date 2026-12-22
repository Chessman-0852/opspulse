import { apiRequest } from "./client.js";

const buildQuery = (params = {}) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
};

export const listIncidents = (params = {}, signal) =>
  apiRequest(`/api/incidents${buildQuery(params)}`, { signal });

export const getIncidentStats = (signal) =>
  apiRequest("/api/incidents/stats", { signal });

export const getIncident = (id, signal) =>
  apiRequest(`/api/incidents/${id}`, { signal });

export const createIncident = (payload) =>
  apiRequest("/api/incidents", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateIncident = (id, payload) =>
  apiRequest(`/api/incidents/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const addTimelineUpdate = (id, payload) =>
  apiRequest(`/api/incidents/${id}/updates`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const toggleChecklistStep = (id, stepId, payload = {}) =>
  apiRequest(`/api/incidents/${id}/checklist/${stepId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const getPostmortem = (id, signal) =>
  apiRequest(`/api/incidents/${id}/postmortem`, { signal });

export const deleteIncident = (id) =>
  apiRequest(`/api/incidents/${id}`, {
    method: "DELETE",
  });
