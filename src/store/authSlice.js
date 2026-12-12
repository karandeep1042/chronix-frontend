import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authApi } from '../api';

export const checkSession = createAsyncThunk('auth/checkSession', async () => {
  try {
    const response = await authApi.me();
    return response.data.user;
  } catch (error) {
    if (error.status === 401 || /sign in|session has expired|could not be found/i.test(error.message)) return null;
    throw error;
  }
});

export const signIn = createAsyncThunk('auth/signIn', async (values, { rejectWithValue }) => {
  try {
    const response = await authApi.login(values);
    return response.data.user;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const registerAccount = createAsyncThunk('auth/register', async (values, { rejectWithValue }) => {
  try {
    const response = await authApi.register(values);
    return response.data.user;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const signOut = createAsyncThunk('auth/signOut', async (_, { getState, rejectWithValue }) => {
  if (getState().auth.demo) return null;
  try {
    await authApi.logout();
    return null;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const saveProfile = createAsyncThunk('auth/saveProfile', async (values, { rejectWithValue }) => {
  try {
    const response = await authApi.updateProfile(values);
    return response.data.user;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const updatePassword = createAsyncThunk('auth/updatePassword', async (values, { rejectWithValue }) => {
  try {
    const response = await authApi.changePassword(values);
    return response.message;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, demo: false, status: 'checking', error: null },
  reducers: {
    enterDemo(state) {
      state.user = {
        id: 'chronix-demo',
        name: 'Demo workspace',
        email: 'demo@chronix.app',
        preferences: { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Calcutta', timeFormat: '24-hour' },
      };
      state.demo = true;
      state.status = 'ready';
      state.error = null;
    },
    clearAuth(state) {
      state.user = null;
      state.demo = false;
      state.status = 'ready';
      state.error = null;
    },
    clearAuthError(state) {
      state.error = null;
    },
    updateDemoUser(state, action) {
      if (!state.demo || !state.user) return;
      state.user = {
        ...state.user,
        name: action.payload.name,
        email: action.payload.email,
        preferences: {
          timeZone: action.payload.timeZone,
          timeFormat: action.payload.timeFormat,
        },
      };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(checkSession.pending, (state) => { state.status = 'checking'; })
      .addCase(checkSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.demo = false;
        state.status = 'ready';
      })
      .addCase(checkSession.rejected, (state, action) => {
        state.user = null;
        state.status = 'ready';
        state.error = action.error.message;
      })
      .addCase(signIn.pending, (state) => { state.status = 'loading'; state.error = null; })
      .addCase(signIn.fulfilled, (state, action) => {
        state.user = action.payload;
        state.demo = false;
        state.status = 'ready';
      })
      .addCase(signIn.rejected, (state, action) => { state.status = 'ready'; state.error = action.payload; })
      .addCase(registerAccount.pending, (state) => { state.status = 'loading'; state.error = null; })
      .addCase(registerAccount.fulfilled, (state, action) => {
        state.user = action.payload;
        state.demo = false;
        state.status = 'ready';
      })
      .addCase(registerAccount.rejected, (state, action) => { state.status = 'ready'; state.error = action.payload; })
      .addCase(signOut.pending, (state) => { state.status = 'loading'; })
      .addCase(signOut.fulfilled, (state) => {
        state.user = null;
        state.demo = false;
        state.status = 'ready';
      })
      .addCase(signOut.rejected, (state, action) => { state.status = 'ready'; state.error = action.payload; })
      .addCase(saveProfile.pending, (state) => { state.error = null; })
      .addCase(saveProfile.fulfilled, (state, action) => { state.user = action.payload; })
      .addCase(saveProfile.rejected, (state, action) => { state.error = action.payload; })
      .addCase(updatePassword.pending, (state) => { state.error = null; })
      .addCase(updatePassword.rejected, (state, action) => { state.error = action.payload; });
  },
});

export const { enterDemo, clearAuth, clearAuthError, updateDemoUser } = authSlice.actions;
export default authSlice.reducer;
