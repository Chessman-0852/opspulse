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

export const listServices = (params = {}, signal) =>
  apiRequest(`/api/services${buildQuery(params)}`, { signal });

export const createService = (payload) =>
  apiRequest("/api/services", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateService = (id, payload) =>
  apiRequest(`/api/services/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteService = (id) =>
  apiRequest(`/api/services/${id}`, {
    method: "DELETE",
  });

export const getBlastRadius = (id, signal) =>
  apiRequest(`/api/services/${id}/blast-radius`, { signal });
