import axios from 'axios';
import { Platform } from 'react-native';
import { API_URL } from '../constants/ApiHelper';
import * as storage from '../utils/storage';

const api = axios.create({ baseURL: API_URL });

// Automatically attach JWT to every request
api.interceptors.request.use(async (config) => {
  const token = await storage.getItem('userToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    // Pages behind sign-in can mount for a moment before the redirect; send nothing for them.
    throw new axios.CanceledError('Signed out');
  }
  return config;
});

// An expired sign-in returns to the login page instead of showing empty screens
api.interceptors.response.use(undefined, async (error) => {
  if (error.response?.data?.error === 'Invalid or expired token.' && Platform.OS === 'web') {
    await storage.deleteItem('userToken');
    await storage.deleteItem('userRole');
    await storage.deleteItem('userName');
    window.location.assign('/login');
  }
  return Promise.reject(error);
});

export default api;
