export const apiRequest = async (path, options = {}) => {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    if (networkErr?.name === "AbortError") {
      throw networkErr;
    }
    const err = new Error(
      networkErr?.message || "Unable to reach the OpsPulse API server"
    );
    err.code = "NETWORK_ERROR";
    err.status = 0;
    err.details = [];
    throw err;
  }

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    payload = await response.json();
  } else {
    const text = await response.text();
    payload = text ? { message: text } : null;
  }

  if (!response.ok || payload?.success === false) {
    const apiErr = payload?.error || {};
    const err = new Error(
      apiErr.message || payload?.message || `Request failed (${response.status})`
    );
    err.code = apiErr.code || "REQUEST_FAILED";
    err.status = response.status;
    err.details = apiErr.details || [];
    throw err;
  }

  return payload;
};
