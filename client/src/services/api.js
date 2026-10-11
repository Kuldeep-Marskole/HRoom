import axios from 'axios';

/**
 * Centralized Axios API instance
 * In development, Vite proxies requests starting with /api to http://localhost:5000/api
 */
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 10000
});

// Request interceptor: Automatically attach JWT token from localStorage if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('staynight_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Standardize error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const customError = {
      message: error.response?.data?.message || error.message || 'Something went wrong',
      status: error.response?.status
    };
    return Promise.reject(customError);
  }
);

/**
 * Health check endpoint test
 */
export async function checkServerHealth() {
  const response = await api.get('/health');
  return response.data;
}

export default api;
