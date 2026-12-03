import axios from 'axios';

/**
 * Centralized Axios API instance
 * In development, Vite proxies requests starting with /api to Express backend
 */
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 15000
});

// Mutex / promise sharing for background refresh calls
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Request interceptor: Automatically attach Access Token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('staynight_access_token') || localStorage.getItem('staynight_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Standardize error handling and handle silent token refreshing
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Check if error is 401 and not already a retry or refresh call
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url.includes('/auth/refresh') &&
      !originalRequest.url.includes('/auth/login')
    ) {
      const refreshToken = localStorage.getItem('staynight_refresh_token');

      if (!refreshToken) {
        // No refresh token available, session is completely dead
        localStorage.removeItem('staynight_access_token');
        localStorage.removeItem('staynight_token');
        localStorage.removeItem('staynight_refresh_token');
        localStorage.removeItem('staynight_user');
        return Promise.reject(formatError(error));
      }

      if (isRefreshing) {
        // Queue pending requests while a refresh call is already in-flight
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Call refresh endpoint directly using raw axios instance to prevent interceptor loop
        const res = await axios.post('/api/auth/refresh', { refreshToken });

        if (res.data.success && res.data.accessToken) {
          const newAccessToken = res.data.accessToken;
          const newRefreshToken = res.data.refreshToken;

          localStorage.setItem('staynight_access_token', newAccessToken);
          localStorage.setItem('staynight_token', newAccessToken);
          if (newRefreshToken) {
            localStorage.setItem('staynight_refresh_token', newRefreshToken);
          }

          api.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
          originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;

          processQueue(null, newAccessToken);
          return api(originalRequest);
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        // Refresh token expired or revoked -> clear storage
        localStorage.removeItem('staynight_access_token');
        localStorage.removeItem('staynight_token');
        localStorage.removeItem('staynight_refresh_token');
        localStorage.removeItem('staynight_user');
        window.dispatchEvent(new Event('staynight_auth_expired'));
        return Promise.reject(formatError(refreshErr));
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(formatError(error));
  }
);

function formatError(error) {
  return {
    message: error.response?.data?.message || error.message || 'Something went wrong. Please try again.',
    code: error.response?.data?.code,
    status: error.response?.status
  };
}

/**
 * Health check endpoint test
 */
export async function checkServerHealth() {
  const response = await api.get('/health');
  return response.data;
}

/**
 * Authentication Service (Phase 2 with Refresh Tokens)
 */
export const authService = {
  async register(userData) {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },

  async refresh(refreshToken) {
    const response = await api.post('/auth/refresh', { refreshToken });
    return response.data;
  },

  async logout(refreshToken) {
    const response = await api.post('/auth/logout', { refreshToken });
    return response.data;
  },

  async getMe() {
    const response = await api.get('/auth/me');
    return response.data;
  },

  async updateProfile(profileData) {
    const response = await api.put('/auth/profile', profileData);
    return response.data;
  },

  async changePassword(passwordData) {
    const response = await api.put('/auth/password', passwordData);
    return response.data;
  }
};

/**
 * Room Management & Discovery Service (Phase 3)
 */
export const roomService = {
  async getAllRooms(params = {}) {
    const response = await api.get('/rooms', { params });
    return response.data;
  },

  async getCities() {
    const response = await api.get('/rooms/cities');
    return response.data;
  },

  async getRoomById(id) {
    const response = await api.get(`/rooms/${id}`);
    return response.data;
  },

  async getSimilarRooms(id) {
    const response = await api.get(`/rooms/${id}/similar`);
    return response.data;
  },

  async getMyRooms() {
    const response = await api.get('/rooms/my-rooms');
    return response.data;
  },

  async createRoom(data) {
    const isFormData = data instanceof FormData;
    const config = isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {};
    const response = await api.post('/rooms', data, config);
    return response.data;
  },

  async updateRoom(id, data) {
    const isFormData = data instanceof FormData;
    const config = isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {};
    const response = await api.put(`/rooms/${id}`, data, config);
    return response.data;
  },

  async deleteRoom(id) {
    const response = await api.delete(`/rooms/${id}`);
    return response.data;
  }
};

/**
 * Places & Distance Engine Service (Phase 4)
 */
export const placeService = {
  async getAllPlaces(params = {}, config = {}) {
    const response = await api.get('/places', { params, signal: config.signal });
    return response.data;
  },

  async getNearbyPlaces(params = {}, config = {}) {
    const response = await api.get('/places/nearby', {
      params,
      signal: config.signal,
      timeout: 25000
    });
    return response.data;
  },

  async getRoomNearbyPlaces(roomId, params = {}, config = {}) {
    const response = await api.get(`/rooms/${roomId}/nearby-places`, {
      params,
      signal: config.signal,
      timeout: 25000
    });
    return response.data;
  }
};

/**
 * Booking & Razorpay Payment Service (Phase 5)
 */
export const bookingService = {
  async createBooking(data) {
    const response = await api.post('/bookings', data);
    return response.data;
  },

  async verifyPayment(data) {
    const response = await api.post('/bookings/verify-payment', data);
    return response.data;
  },

  async getMyBookings() {
    const response = await api.get('/bookings/my-bookings');
    return response.data;
  },

  async getOwnerReservations() {
    const response = await api.get('/bookings/owner-reservations');
    return response.data;
  },

  async getBookingById(id) {
    const response = await api.get(`/bookings/${id}`);
    return response.data;
  },

  async cancelBooking(id) {
    const response = await api.patch(`/bookings/${id}/cancel`);
    return response.data;
  }
};

export default api;
