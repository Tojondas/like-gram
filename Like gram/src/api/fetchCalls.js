export async function fetchAPI(url, method = "GET", body = null) {
  try {
    const token = localStorage.getItem("auth_token");
    const headers = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const fetchConfig = {
      method: method.toUpperCase(),
      headers,
    };

    if (body !== null && method.toUpperCase() !== "GET") {
      fetchConfig.body = JSON.stringify(body);
    }

    const response = await fetch(url, fetchConfig);
    const data = await response.json().catch(() => ({
      status: false,
      message: "Invalid server response",
    }));

    return data;
  } catch (error) {
    console.error("Error fetching data:", error);
    return {
      status: false,
      message: "Cannot connect to backend server (http://127.0.0.1:8000). Make sure the server is running.",
    };
  }
}
