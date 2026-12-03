import axios from 'axios';
import { API_URL } from '../constants/ApiHelper';
import * as storage from '../utils/storage';

const api = axios.create({ baseURL: API_URL });

// Automatically attach JWT to every request
api.interceptors.request.use(async (config) => {
  const token = await storage.getItem('userToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
