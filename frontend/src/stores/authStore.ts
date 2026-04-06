import { create } from 'zustand';
import { apiCall } from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  avatar_url: string;
  rating: number;
  verified_phone: boolean;
  verified_id: boolean;
  vehicles?: any[];
  preferences?: string[];
  bio?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isReady: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  updateUser: (data: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: false,
  isReady: false,

  login: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      const data = await apiCall('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      await AsyncStorage.setItem('auth_token', data.access_token);
      set({
        user: {
          id: data.id,
          email: data.email,
          name: data.name,
          phone: data.phone,
          avatar_url: data.avatar_url || '',
          rating: data.rating || 0,
          verified_phone: data.verified_phone || false,
          verified_id: data.verified_id || false,
        },
        token: data.access_token,
        isLoading: false,
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  register: async (name: string, email: string, password: string, phone?: string) => {
    set({ isLoading: true });
    try {
      const data = await apiCall('/auth/register', {
        method: 'POST',
        body: { name, email, password, phone },
      });
      await AsyncStorage.setItem('auth_token', data.access_token);
      set({
        user: {
          id: data.id,
          email: data.email,
          name: data.name,
          phone: data.phone || '',
          avatar_url: '',
          rating: 0,
          verified_phone: false,
          verified_id: false,
        },
        token: data.access_token,
        isLoading: false,
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    await AsyncStorage.removeItem('auth_token');
    set({ user: null, token: null });
  },

  checkAuth: async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      if (!token) {
        set({ isReady: true });
        return;
      }
      const user = await apiCall('/auth/me', { token });
      set({ user, token, isReady: true });
    } catch {
      await AsyncStorage.removeItem('auth_token');
      set({ user: null, token: null, isReady: true });
    }
  },

  updateUser: (data: Partial<User>) => {
    const current = get().user;
    if (current) {
      set({ user: { ...current, ...data } });
    }
  },
}));
