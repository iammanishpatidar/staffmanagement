import {
  AuthTokens,
  LoginResponse,
  OtpPurpose,
  RegisterResponse,
} from '@/types/auth';
import axiosInstance from '@/utils/axios';
import axios from 'axios';

const baseUrl = '/auth';

const authService = {
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const response = await axiosInstance.post(`${baseUrl}/login`, {
      email,
      password,
    });
    return response.data.data;
  },

  register: async (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ): Promise<RegisterResponse> => {
    const response = await axiosInstance.post(`${baseUrl}/signup`, {
      email,
      password,
      firstName,
      lastName,
    });
    return response.data.data;
  },

  refreshToken: async (
    refreshToken: string,
    sessionId: string,
    deviceId: string,
  ): Promise<AuthTokens> => {
    const refreshAxios = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const response = await refreshAxios.post(`${baseUrl}/refresh`, {
      refreshToken,
      sessionId,
      deviceId,
    });

    return response.data;
  },

  logout: async (refreshToken: string, sessionId: string): Promise<void> => {
    try {
      if (refreshToken) {
        await axiosInstance.post(`${baseUrl}/logout`, {
          refreshToken,
          sessionId,
        });
      }
    } catch (error) {
      console.warn('Server logout failed:', error);
    }
  },

  verifyToken: async (token: string): Promise<boolean> => {
    try {
      await axiosInstance.get(`${baseUrl}/verify`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      return true;
    } catch {
      return false;
    }
  },

  verifyEmail: async (
    email: string,
    otp: string,
  ): Promise<{ message: string }> => {
    const response = await axiosInstance.post(`${baseUrl}/verify-email`, {
      email,
      otp,
    });
    return response.data.data;
  },

  requestOtp: async (
    email: string,
    purpose: OtpPurpose,
  ): Promise<{ message: string }> => {
    const response = await axiosInstance.post(`${baseUrl}/otp/request`, {
      email,
      purpose,
    });
    return response.data.data;
  },
};

export default authService;
