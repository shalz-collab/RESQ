import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Shield, Phone, ArrowLeft, MapPin, CheckCircle, Navigation, AlertTriangle, 
  Clock, Users, Loader2, RefreshCw, ExternalLink, Crosshair, User, FileText,
  Droplets, Home, Heart, AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { LiveActivityFeed } from '@/components/LiveActivityFeed';
import {
  Coordinates,
  calculateDistance,
  formatDistance,
  estimateETA,
  openNavigation,
  getCurrentPosition,
} from '@/lib/navigation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { formatDistanceToNow } from 'date-fns';

const VolunteerPortal = () => {
  const { user, isAuthenticated, sendOTP, verifyOTP, logout } = useAuth();
  const [phone, setPhone] = useState('+918220911995');
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [selectedEmergency, setSelectedEmergency] = useState<any>(null);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [verifyData, setVerifyData] = useState({ needs: '', urgency: 'high', quantity: '' });

  useEffect(() => {
    if (isAuthenticated && user?.role === 'volunteer') {
      fetchEmergencies();
      fetchUserLocation();

      const channel = supabase
        .channel('volunteer-emergencies')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'emergencies' }, () => {
          fetchEmergencies();
        })
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [isAuthenticated, user]);

  const fetchEmergencies = async () => {
    const { data } = await supabase
      .from('emergencies')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setEmergencies(data);
  };

  const fetchUserLocation = async () => {
    setLocationLoading(true);
    try {
      const coords = await getCurrentPosition();
      setUserLocation(coords);
      toast({ title: 'Location detected', description: 'GPS location acquired successfully' });
    } catch (err) {
      console.log('Location error:', err);
      setUserLocation({ latitude: 13.0827, longitude: 80.2707 });
      toast({ 
        title: 'Using default location', 
        description: 'Chennai center (demo mode)',
        variant: 'destructive'
      });
    } finally {
      setLocationLoading(false);
    }
  };

  const handleSendOTP = async () => {
    setLoading(true);
    const result = await sendOTP(phone, 'volunteer');
    if (result.success) {
      setDemoOtp(result.demoOtp || '');
      setStep('otp');
      toast({ title: 'OTP Sent', description: 'Check your phone for the verification code' });
    }
    setLoading(false);
  };

  const handleVerifyOTP = async () => {
    setLoading(true);
    await verifyOTP(phone, otp, 'volunteer');
    setLoading(false);
  };

  const handleNavigate = (emergency: any) => {
    openNavigation(
      { latitude: Number(emergency.latitude), longitude: Number(emergency.longitude) },
      userLocation || undefined
    );
  };

  const openVerifyModal = (emergency: any) => {
    setSelectedEmergency(emergency);
    setVerifyData({ needs: '', urgency: 'high', quantity: '' });
    setVerifyModalOpen(true);
  };

  const openDetailModal = (emergency: any) => {
    setSelectedEmergency(emergency);
    setDetailModalOpen(true);
  };

  const handleVerify = async () => {
    if (!selectedEmergency) return;
    
    await supabase.from('emergencies').update({
      status: 'verified',
      verified_needs: verifyData.needs || 'Confirmed on-site',
      ground_urgency: verifyData.urgency,
      verified_quantity: verifyData.quantity ? parseInt(verifyData.quantity) : null,
    }).eq('id', selectedEmergency.id);
    
    // Add to status history
    await supabase.from('status_history').insert({
      emergency_id: selectedEmergency.id,
      status: 'verified',
      notes: `Verified by volunteer: ${verifyData.needs}`,
    });
    
    toast({ title: 'Verified!', description: 'Report sent to NGO for aid dispatch' });
    setVerifyModalOpen(false);
    fetchEmergencies();
  };

  const getDistanceInfo = (emergency: any) => {
    if (!userLocation || !emergency.latitude || !emergency.longitude) return null;
    const dist = calculateDistance(userLocation, {
      latitude: Number(emergency.latitude),
      longitude: Number(emergency.longitude),
    });
    return { distance: formatDistance(dist), eta: estimateETA(dist), raw: dist };
  };

  const getEmergencyIcon = (type: string) => {
    const icons: Record<string, any> = {
      food: AlertCircle,
      water: Droplets,
      medical: Heart,
      shelter: Home,
      rescue: AlertTriangle,
    };
    return icons[type] || AlertCircle;
  };

  const getRiskBadge = (level: string) => {
    const classes: Record<string, string> = {
      critical: 'badge-critical',
      high: 'badge-high',
      medium: 'badge-medium',
      low: 'badge-low',
    };
    return classes[level] || 'status-submitted';
  };

  const getStatusBadge = (status: string) => {
    const classes: Record<string, string> = {
      submitted: 'status-submitted',
      volunteer_assigned: 'status-assigned',
      verified: 'status-verified',
      aid_dispatched: 'status-dispatched',
      completed: 'status-completed',
    };
    return classes[status] || 'status-submitted';
  };

  // Login Screen
  if (!isAuthenticated || user?.role !== 'volunteer') {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="glass-card border-0 border-b">
          <div className="container mx-auto px-4 py-4 flex items-center gap-4">
            <Link to="/" className="p-2 hover:bg-secondary rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-emergency flex items-center justify-center">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <span className="font-display text-xl font-bold">Volunteer Portal</span>
                <p className="text-xs text-muted-foreground">Field Verification Team</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-md p-8 animate-fade-in">
            <div className="text-center mb-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-emergency flex items-center justify-center">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h2 className="font-display text-2xl font-bold">Volunteer Login</h2>
              <p className="text-muted-foreground mt-2">Verify emergencies & coordinate relief</p>
            </div>

            {step === 'phone' ? (
              <div className="space-y-4">
                <div>
                  <label className="text-sm text-muted-foreground mb-2 block">Phone Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="input-emergency pl-10"
                      placeholder="+91..."
                    />
                  </div>
                </div>
                <Button onClick={handleSendOTP} disabled={loading} className="w-full btn-emergency">
                  {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  {loading ? 'Sending...' : 'Send OTP'}
                </Button>
                <p className="text-xs text-muted-foreground text-center">
                  Only verified volunteers can access this portal
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-success/10 border border-success/20 rounded-xl text-center">
                  <p className="text-sm">Enter the OTP sent to your phone</p>
                  {demoOtp && (
                    <p className="text-xs mt-1 text-muted-foreground">
                      Demo OTP: <span className="font-mono font-bold text-success">{demoOtp}</span>
                    </p>
                  )}
                </div>
                <Input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="input-emergency text-center text-2xl tracking-[0.5em]"
                  placeholder="000000"
                  maxLength={6}
                />
                <Button onClick={handleVerifyOTP} disabled={loading} className="w-full btn-emergency">
                  {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  {loading ? 'Verifying...' : 'Verify & Login'}
                </Button>
                <Button variant="ghost" onClick={() => setStep('phone')} className="w-full">
                  Back
                </Button>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // Dashboard
  const myAssignments = emergencies.filter((e) => e.assigned_volunteer_id === user.id);
  const nearbyUnassigned = emergencies
    .filter((e) => !e.assigned_volunteer_id && e.status === 'submitted')
    .map((e) => ({ ...e, distanceInfo: getDistanceInfo(e) }))
    .sort((a, b) => (a.distanceInfo?.raw || Infinity) - (b.distanceInfo?.raw || Infinity));

  return (
    <div className="min-h-screen flex flex-col">
      <header className="glass-card border-0 border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="p-2 hover:bg-secondary rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <span className="font-display text-xl font-bold">Welcome, {user.name}</span>
              <p className="text-xs text-muted-foreground">Field Volunteer</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchUserLocation}
              disabled={locationLoading}
              className="hidden md:flex"
            >
              {locationLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crosshair className="w-4 h-4" />
              )}
              <span className="ml-2">
                {userLocation ? 'Location Active' : 'Get Location'}
              </span>
            </Button>
            <Button variant="outline" size="sm" onClick={logout}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-6 space-y-6">
        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="stat-card">
            <p className="text-3xl font-display font-bold text-primary">{myAssignments.length}</p>
            <p className="text-sm text-muted-foreground">Assigned</p>
          </div>
          <div className="stat-card">
            <p className="text-3xl font-display font-bold text-accent">
              {myAssignments.filter((e) => e.status === 'volunteer_assigned').length}
            </p>
            <p className="text-sm text-muted-foreground">Pending</p>
          </div>
          <div className="stat-card">
            <p className="text-3xl font-display font-bold text-success">
              {myAssignments.filter((e) => e.status === 'verified').length}
            </p>
            <p className="text-sm text-muted-foreground">Verified</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* My Assignments */}
          <div className="lg:col-span-2 space-y-6">
            <div className="glass-card p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-primary" />
                  My Assignments ({myAssignments.length})
                </h3>
                <Button variant="ghost" size="sm" onClick={fetchEmergencies}>
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar">
                {myAssignments.map((e) => {
                  const distInfo = getDistanceInfo(e);
                  const EmergencyIcon = getEmergencyIcon(e.emergency_type);
                  return (
                    <div
                      key={e.id}
                      className="glass-card p-4 border-l-4 border-primary hover:bg-secondary/20 transition-colors cursor-pointer"
                      onClick={() => openDetailModal(e)}
                    >
                      <div className="flex flex-wrap justify-between items-start gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <EmergencyIcon className="w-4 h-4 text-primary" />
                          </div>
                          <div>
                            <span className="font-mono font-bold text-lg">{e.tracking_id}</span>
                            <span className="ml-2 text-xs uppercase px-2 py-0.5 bg-secondary rounded">
                              {e.emergency_type}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          {e.risk_level && (
                            <span className={getRiskBadge(e.risk_level)}>{e.risk_level}</span>
                          )}
                          <span className={getStatusBadge(e.status)}>
                            {e.status?.replace('_', ' ')}
                          </span>
                        </div>
                      </div>

                      {/* Reporter Info */}
                      {e.reporter_name && (
                        <div className="flex items-center gap-2 text-sm mb-2 p-2 bg-secondary/30 rounded-lg">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{e.reporter_name}</span>
                          {e.reporter_phone && (
                            <a href={`tel:${e.reporter_phone}`} className="text-primary hover:underline ml-2">
                              {e.reporter_phone}
                            </a>
                          )}
                        </div>
                      )}

                      <p className="text-sm mb-3">{e.description}</p>

                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-4">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          {e.location_address}
                        </div>
                        <div className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {e.people_affected} affected
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {formatDistanceToNow(new Date(e.created_at), { addSuffix: true })}
                        </div>
                      </div>

                      {/* Distance & ETA */}
                      {distInfo && (
                        <div className="flex items-center gap-6 p-3 bg-gradient-to-r from-primary/10 to-accent/10 rounded-lg mb-4">
                          <div className="flex items-center gap-2">
                            <Navigation className="w-4 h-4 text-accent" />
                            <span className="font-bold">{distInfo.distance}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-success" />
                            <span className="font-bold">ETA {distInfo.eta}</span>
                          </div>
                        </div>
                      )}

                      <div className="flex gap-2" onClick={(ev) => ev.stopPropagation()}>
                        <Button
                          size="sm"
                          onClick={() => handleNavigate(e)}
                          className="flex-1 bg-gradient-emergency hover:opacity-90"
                        >
                          <Navigation className="w-4 h-4 mr-1" />
                          Navigate
                          <ExternalLink className="w-3 h-3 ml-1" />
                        </Button>
                        {e.status === 'volunteer_assigned' && (
                          <Button
                            size="sm"
                            onClick={() => openVerifyModal(e)}
                            className="flex-1 bg-success hover:bg-success/90"
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Verify
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {myAssignments.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-30" />
                    <p>No assignments yet</p>
                    <p className="text-sm">NGOs will assign emergencies to you</p>
                  </div>
                )}
              </div>
            </div>

            {/* Nearby Unassigned */}
            <div className="glass-card p-4">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-accent" />
                Nearby Unassigned ({nearbyUnassigned.length})
              </h3>
              <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar">
                {nearbyUnassigned.slice(0, 5).map((e) => {
                  const EmergencyIcon = getEmergencyIcon(e.emergency_type);
                  return (
                    <div 
                      key={e.id} 
                      className="glass-card p-3 opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                      onClick={() => openDetailModal(e)}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <EmergencyIcon className="w-4 h-4 text-muted-foreground" />
                          <span className="font-mono text-sm">{e.tracking_id}</span>
                          {e.distanceInfo && (
                            <span className="text-xs bg-secondary px-2 py-0.5 rounded">
                              {e.distanceInfo.distance}
                            </span>
                          )}
                        </div>
                        <span className={getRiskBadge(e.risk_level || 'medium')}>
                          {e.risk_level || 'Unrated'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mb-2">{e.location_address}</p>
                      <p className="text-sm">{e.description?.slice(0, 80)}...</p>
                    </div>
                  );
                })}
                {nearbyUnassigned.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    No unassigned emergencies nearby
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Live Feed */}
          <div className="space-y-6">
            <LiveActivityFeed />
          </div>
        </div>
      </main>

      {/* Verify Modal */}
      <Dialog open={verifyModalOpen} onOpenChange={setVerifyModalOpen}>
        <DialogContent className="glass-card max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-success" />
              Verify Emergency
            </DialogTitle>
            <DialogDescription>
              Confirm the on-ground situation for {selectedEmergency?.tracking_id}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">Verified Needs</label>
              <Textarea
                value={verifyData.needs}
                onChange={(e) => setVerifyData({ ...verifyData, needs: e.target.value })}
                placeholder="Describe what you observed on-site..."
                className="input-emergency"
                rows={3}
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">Verified Quantity (people)</label>
              <Input
                type="number"
                value={verifyData.quantity}
                onChange={(e) => setVerifyData({ ...verifyData, quantity: e.target.value })}
                placeholder="Actual number of people affected"
                className="input-emergency"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-2 block">Ground Urgency</label>
              <div className="grid grid-cols-4 gap-2">
                {['critical', 'high', 'medium', 'low'].map((level) => (
                  <button
                    key={level}
                    onClick={() => setVerifyData({ ...verifyData, urgency: level })}
                    className={`p-2 rounded-lg text-xs font-medium capitalize transition-all ${
                      verifyData.urgency === level
                        ? getRiskBadge(level)
                        : 'bg-secondary hover:bg-secondary/80'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
            <Button onClick={handleVerify} className="w-full bg-success hover:bg-success/90">
              <CheckCircle className="w-4 h-4 mr-2" />
              Submit Verification
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail Modal */}
      <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
        <DialogContent className="glass-card max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              Emergency Details
            </DialogTitle>
          </DialogHeader>
          {selectedEmergency && (
            <div className="space-y-4 pt-4">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-xl">{selectedEmergency.tracking_id}</span>
                <div className="flex gap-2">
                  {selectedEmergency.risk_level && (
                    <span className={getRiskBadge(selectedEmergency.risk_level)}>
                      {selectedEmergency.risk_level}
                    </span>
                  )}
                  <span className={getStatusBadge(selectedEmergency.status)}>
                    {selectedEmergency.status?.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="p-4 bg-secondary/30 rounded-lg space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-primary" />
                  <span className="font-medium capitalize">{selectedEmergency.emergency_type} Emergency</span>
                </div>
                <p className="text-sm">{selectedEmergency.description}</p>
              </div>

              {selectedEmergency.reporter_name && (
                <div className="p-4 bg-primary/5 border border-primary/20 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-2">REPORTED BY</p>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{selectedEmergency.reporter_name}</p>
                      {selectedEmergency.reporter_phone && (
                        <a 
                          href={`tel:${selectedEmergency.reporter_phone}`} 
                          className="text-sm text-primary hover:underline"
                        >
                          {selectedEmergency.reporter_phone}
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-secondary/30 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">PEOPLE AFFECTED</p>
                  <p className="text-xl font-bold">{selectedEmergency.people_affected}</p>
                </div>
                <div className="p-3 bg-secondary/30 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">SUBMITTED</p>
                  <p className="text-sm font-medium">
                    {formatDistanceToNow(new Date(selectedEmergency.created_at), { addSuffix: true })}
                  </p>
                </div>
              </div>

              <div className="p-4 bg-secondary/30 rounded-lg">
                <p className="text-xs text-muted-foreground mb-2">LOCATION</p>
                <p className="text-sm mb-2">{selectedEmergency.location_address}</p>
                <p className="text-xs text-muted-foreground">
                  {selectedEmergency.latitude}, {selectedEmergency.longitude}
                </p>
              </div>

              {selectedEmergency.verified_needs && (
                <div className="p-4 bg-success/10 border border-success/20 rounded-lg">
                  <p className="text-xs text-success font-semibold mb-2">VERIFIED NEEDS</p>
                  <p className="text-sm">{selectedEmergency.verified_needs}</p>
                </div>
              )}

              <Button
                onClick={() => {
                  handleNavigate(selectedEmergency);
                  setDetailModalOpen(false);
                }}
                className="w-full bg-gradient-emergency hover:opacity-90"
              >
                <Navigation className="w-4 h-4 mr-2" />
                Navigate to Location
                <ExternalLink className="w-3 h-3 ml-2" />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VolunteerPortal;
