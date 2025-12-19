import { useState, useEffect, useCallback } from 'react';
import { User, Session, getSession, saveSession, clearSession } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export const useAuth = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const currentSession = getSession();
    setSession(currentSession);
    setLoading(false);
  }, []);

  const sendOTP = useCallback(async (phone: string, role: 'volunteer' | 'ngo') => {
    try {
      const { data, error } = await supabase.functions.invoke('send-otp', {
        body: { phone, role },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      return { 
        success: true, 
        demoOtp: data.demo_otp,
        user: data.user 
      };
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to send OTP",
        variant: "destructive",
      });
      return { success: false, error: error.message };
    }
  }, []);

  const verifyOTP = useCallback(async (phone: string, code: string, role: 'volunteer' | 'ngo') => {
    try {
      const { data, error } = await supabase.functions.invoke('verify-otp', {
        body: { phone, code, role },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      const newSession: Session = {
        user: data.user,
        token: data.session_token,
      };

      saveSession(newSession);
      setSession(newSession);

      toast({
        title: "Welcome!",
        description: `Logged in as ${data.user.name}`,
      });

      return { success: true, user: data.user };
    } catch (error: any) {
      toast({
        title: "Verification Failed",
        description: error.message || "Invalid OTP",
        variant: "destructive",
      });
      return { success: false, error: error.message };
    }
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out",
    });
  }, []);

  return {
    session,
    user: session?.user || null,
    loading,
    isAuthenticated: !!session,
    sendOTP,
    verifyOTP,
    logout,
  };
};
