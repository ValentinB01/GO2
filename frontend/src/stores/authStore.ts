import { create } from 'zustand';
import { supabase } from '../api/client'; // Asigură-te că calea este corectă

// Am păstrat interfața User exact la fel pentru a nu-ți strica interfața grafică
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
  token: any;
  user: User | null;
  isLoading: boolean;
  isReady: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  updateUser: (data: Partial<User>) => void;
}

// Funcție ajutătoare pentru a prelua datele extra din tabelul "profiles"
const fetchUserProfile = async (userId: string, email: string): Promise<User> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('Eroare la preluarea profilului:', error.message);
  }

  return {
    id: userId,
    email: email, // Email-ul vine din Auth, restul din baza de date
    name: data?.name || '',
    phone: data?.phone || '',
    avatar_url: data?.avatar_url || '',
    rating: data?.rating || 0,
    verified_phone: data?.verified_phone || false,
    verified_id: data?.verified_id || false,
    vehicles: data?.vehicles || [],
    preferences: data?.preferences || [],
    bio: data?.bio || ''
  };
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: false,
  isReady: false,

  login: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      // 1. Logare in sistemul de auth
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      // 2. Preluare date de profil din baza de date
      if (data.user && data.user.email) {
        const userProfile = await fetchUserProfile(data.user.id, data.user.email);
        set({ user: userProfile, isLoading: false });
      }
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  register: async (name: string, email: string, password: string, phone?: string) => {
    set({ isLoading: true });
    try {
      // 1. Creare cont în sistemul de auth Supabase
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;

      // 2. Inserare detalii extra în tabelul profiles
      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .insert([
            { id: data.user.id, name: name, phone: phone || '' }
          ]);
        
        if (profileError) throw profileError;

        // Setăm utilizatorul în starea locală
        const newUser: User = {
          id: data.user.id,
          email: email,
          name: name,
          phone: phone || '',
          avatar_url: '',
          rating: 0,
          verified_phone: false,
          verified_id: false,
        };
        set({ user: newUser, isLoading: false });
      }
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    // Supabase se ocupă automat de curățarea token-urilor din telefon
    await supabase.auth.signOut();
    set({ user: null });
  },

  checkAuth: async () => {
    try {
      // Verificăm dacă există o sesiune activă (token salvat intern de Supabase)
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error || !session) {
        set({ user: null, isReady: true });
        return;
      }

      // Dacă există sesiunea, refacem profilul utilizatorului
      if (session.user && session.user.email) {
        const userProfile = await fetchUserProfile(session.user.id, session.user.email);
        set({ user: userProfile, isReady: true });
      } else {
        set({ user: null, isReady: true });
      }
    } catch {
      set({ user: null, isReady: true });
    }
  },

  updateUser: (data: Partial<User>) => {
    // Această funcție momentan actualizează doar starea locală.
    // Pentru a salva modificările în baza de date, va trebui să adaugi și un apel supabase.from('profiles').update(data)...
    const current = get().user;
    if (current) {
      set({ user: { ...current, ...data } });
    }
  },
}));