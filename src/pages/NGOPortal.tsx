import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Shield, Phone, ArrowLeft, MapPin, Users, AlertTriangle, Truck, Package, 
  Clock, Loader2, RefreshCw, CheckCircle, ExternalLink, User, FileText,
  Droplets, Home, Heart, AlertCircle, Navigation, Plus, Edit2, Minus, Save, X
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { SupplyGapDashboard } from '@/components/SupplyGapDashboard';
import { LiveActivityFeed } from '@/components/LiveActivityFeed';
import { formatDistanceToNow } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const NGOPortal = () => {
  const { user, isAuthenticated, sendOTP, verifyOTP, logout } = useAuth();
  const [phone, setPhone] = useState('+918220911995');
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [emergencies, setEmergencies] = useState<any[]>([]);
  const [volunteers, setVolunteers] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedEmergency, setSelectedEmergency] = useState<any>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  
  // Inventory management state
  const [editingInventory, setEditingInventory] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState<number>(0);
  const [addingItem, setAddingItem] = useState(false);
  const [newItem, setNewItem] = useState({
    item_name: '',
    category: 'food' as const,
    quantity: 0,
    unit: 'units',
    location_address: '',
  });

  useEffect(() => {
    if (isAuthenticated && user?.role === 'ngo') {
      fetchData();
      
      const channel = supabase
        .channel('ngo-emergencies')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'emergencies' }, () => {
          fetchData();
        })
        .subscribe();
      
      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [isAuthenticated, user]);

  const fetchData = async () => {
    setRefreshing(true);
    const [emergRes, volRes, invRes] = await Promise.all([
      supabase.from('emergencies').select('*').order('created_at', { ascending: false }),
      supabase.from('verified_users').select('*').eq('role', 'volunteer'),
      supabase.from('inventory').select('*'),
    ]);
    if (emergRes.data) setEmergencies(emergRes.data);
    if (volRes.data) setVolunteers(volRes.data);
    if (invRes.data) setInventory(invRes.data);
    setRefreshing(false);
  };

  const handleSendOTP = async () => {
    setLoading(true);
    const result = await sendOTP(phone, 'ngo');
    if (result.success) {
      setDemoOtp(result.demoOtp || '');
      setStep('otp');
      toast({ title: 'OTP Sent', description: 'Check your phone for the verification code' });
    }
    setLoading(false);
  };

  const handleVerifyOTP = async () => {
    setLoading(true);
    await verifyOTP(phone, otp, 'ngo');
    setLoading(false);
  };

  const setRiskLevel = async (id: string, level: string) => {
    await supabase.from('emergencies').update({ risk_level: level as any }).eq('id', id);
    toast({ title: 'Risk Level Updated', description: `Set to ${level}` });
    fetchData();
  };

  const assignVolunteer = async (emergencyId: string, volunteerId: string) => {
    await supabase.from('emergencies').update({ 
      assigned_volunteer_id: volunteerId, 
      status: 'volunteer_assigned' 
    }).eq('id', emergencyId);
    
    // Add to status history
    await supabase.from('status_history').insert({
      emergency_id: emergencyId,
      status: 'volunteer_assigned',
      notes: 'Volunteer assigned by NGO coordinator',
    });
    
    toast({ title: 'Volunteer Assigned!', description: 'Volunteer has been notified' });
    fetchData();
  };

  const dispatchAid = async (id: string) => {
    await supabase.from('emergencies').update({ status: 'aid_dispatched' }).eq('id', id);
    
    await supabase.from('status_history').insert({
      emergency_id: id,
      status: 'aid_dispatched',
      notes: 'Aid dispatched by NGO',
    });
    
    toast({ title: 'Aid Dispatched!', description: 'Relief supplies are on the way' });
    fetchData();
  };

  const completeCase = async (id: string) => {
    await supabase.from('emergencies').update({ status: 'completed' }).eq('id', id);
    
    await supabase.from('status_history').insert({
      emergency_id: id,
      status: 'completed',
      notes: 'Case completed and closed',
    });
    
    toast({ title: 'Case Completed!', description: 'Emergency has been resolved' });
    fetchData();
  };

  // Inventory CRUD operations
  const updateInventoryQuantity = async (itemId: string, newQuantity: number) => {
    if (newQuantity < 0) {
      toast({ title: 'Error', description: 'Quantity cannot be negative', variant: 'destructive' });
      return;
    }
    
    const { error } = await supabase
      .from('inventory')
      .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
      .eq('id', itemId);
    
    if (error) {
      toast({ title: 'Error', description: 'Failed to update inventory', variant: 'destructive' });
    } else {
      toast({ title: 'Stock Updated', description: `Quantity updated to ${newQuantity}` });
      setEditingInventory(null);
      fetchData();
    }
  };

  const adjustStock = async (itemId: string, currentQty: number, change: number) => {
    const newQty = currentQty + change;
    if (newQty < 0) {
      toast({ title: 'Error', description: 'Insufficient stock', variant: 'destructive' });
      return;
    }
    await updateInventoryQuantity(itemId, newQty);
  };

  const addInventoryItem = async () => {
    if (!newItem.item_name.trim()) {
      toast({ title: 'Error', description: 'Item name is required', variant: 'destructive' });
      return;
    }
    
    const { error } = await supabase.from('inventory').insert({
      item_name: newItem.item_name,
      category: newItem.category,
      quantity: newItem.quantity,
      unit: newItem.unit,
      location_address: newItem.location_address,
      ngo_id: user.id,
    });
    
    if (error) {
      toast({ title: 'Error', description: 'Failed to add item', variant: 'destructive' });
    } else {
      toast({ title: 'Item Added', description: `${newItem.item_name} added to inventory` });
      setAddingItem(false);
      setNewItem({ item_name: '', category: 'food', quantity: 0, unit: 'units', location_address: '' });
      fetchData();
    }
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

  const openInMaps = (lat: number, lng: number) => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
  };

  const openDetailModal = (emergency: any) => {
    setSelectedEmergency(emergency);
    setDetailModalOpen(true);
  };

  const getVolunteerName = (volunteerId: string) => {
    const vol = volunteers.find(v => v.id === volunteerId);
    return vol?.name || 'Unknown';
  };

  // Login Screen
  if (!isAuthenticated || user?.role !== 'ngo') {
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
                <span className="font-display text-xl font-bold">NGO Portal</span>
                <p className="text-xs text-muted-foreground">Coordination Center</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-md p-8 animate-fade-in">
            <div className="text-center mb-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-emergency flex items-center justify-center">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <h2 className="font-display text-2xl font-bold">NGO Login</h2>
              <p className="text-muted-foreground mt-2">Coordinate relief operations</p>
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
                  Only verified NGO coordinators can access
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

  // Dashboard Stats
  const stats = {
    total: emergencies.length,
    critical: emergencies.filter((e) => e.risk_level === 'critical').length,
    pending: emergencies.filter((e) => e.status === 'submitted').length,
    inProgress: emergencies.filter((e) => ['volunteer_assigned', 'verified'].includes(e.status)).length,
    completed: emergencies.filter((e) => e.status === 'completed').length,
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="glass-card border-0 border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="p-2 hover:bg-secondary rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <span className="font-display text-xl font-bold">{user.organization_name || user.name}</span>
              <p className="text-xs text-muted-foreground">NGO Coordinator</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchData} disabled={refreshing}>
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
            <Button variant="outline" size="sm" onClick={logout}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-6 space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="stat-card">
            <p className="text-3xl font-display font-bold">{stats.total}</p>
            <p className="text-sm text-muted-foreground">Total Cases</p>
          </div>
          <div className="stat-card">
            <p className="text-3xl font-display font-bold text-critical">{stats.critical}</p>
            <p className="text-sm text-muted-foreground">Critical</p>
          </div>
          <div className="stat-card">
            <p className="text-3xl font-display font-bold text-accent">{stats.pending}</p>
            <p className="text-sm text-muted-foreground">Pending</p>
          </div>
          <div className="stat-card">
            <p className="text-3xl font-display font-bold text-blue-400">{stats.inProgress}</p>
            <p className="text-sm text-muted-foreground">In Progress</p>
          </div>
          <div className="stat-card">
            <p className="text-3xl font-display font-bold text-success">{stats.completed}</p>
            <p className="text-sm text-muted-foreground">Completed</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="emergencies" className="space-y-4">
              <TabsList className="grid w-full grid-cols-3 h-12">
                <TabsTrigger value="emergencies" className="text-sm">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Emergencies
                </TabsTrigger>
                <TabsTrigger value="supply-gap" className="text-sm">
                  <Package className="w-4 h-4 mr-2" />
                  Supply Gap
                </TabsTrigger>
                <TabsTrigger value="inventory" className="text-sm">
                  <Truck className="w-4 h-4 mr-2" />
                  Inventory
                </TabsTrigger>
              </TabsList>

              <TabsContent value="emergencies">
                <div className="glass-card p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-primary" />
                      Emergency Requests
                    </h3>
                    <span className="text-sm text-muted-foreground">
                      {emergencies.length} total
                    </span>
                  </div>
                  
                  <div className="space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar">
                    {emergencies.map((e) => {
                      const EmergencyIcon = getEmergencyIcon(e.emergency_type);
                      return (
                        <div
                          key={e.id}
                          className="glass-card p-4 border-l-4 hover:bg-secondary/20 transition-colors cursor-pointer"
                          style={{
                            borderColor:
                              e.risk_level === 'critical'
                                ? 'hsl(0 90% 50%)'
                                : e.risk_level === 'high'
                                ? 'hsl(25 95% 50%)'
                                : 'hsl(var(--border))',
                          }}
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
                                <span className="text-muted-foreground ml-2">{e.reporter_phone}</span>
                              )}
                            </div>
                          )}

                          <p className="text-sm mb-3">{e.description}</p>

                          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-4">
                            <button 
                              className="flex items-center gap-1 hover:text-primary transition-colors"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                openInMaps(e.latitude, e.longitude);
                              }}
                            >
                              <MapPin className="w-4 h-4" />
                              {e.location_address}
                              <ExternalLink className="w-3 h-3" />
                            </button>
                            <div className="flex items-center gap-1">
                              <Users className="w-4 h-4" />
                              {e.people_affected} affected
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {formatDistanceToNow(new Date(e.created_at), { addSuffix: true })}
                            </div>
                          </div>

                          {/* Assigned Volunteer */}
                          {e.assigned_volunteer_id && (
                            <div className="p-2 bg-primary/5 border border-primary/20 rounded-lg mb-3">
                              <p className="text-xs text-muted-foreground">ASSIGNED TO</p>
                              <p className="font-medium">{getVolunteerName(e.assigned_volunteer_id)}</p>
                            </div>
                          )}

                          {/* Verified Needs */}
                          {e.status === 'verified' && e.verified_needs && (
                            <div className="p-3 bg-accent/10 border border-accent/20 rounded-lg mb-4">
                              <p className="text-xs text-accent font-semibold mb-1">VERIFIED NEEDS</p>
                              <p className="text-sm">{e.verified_needs}</p>
                              {e.ground_urgency && (
                                <span className={`mt-2 inline-block ${getRiskBadge(e.ground_urgency)}`}>
                                  Ground: {e.ground_urgency}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2" onClick={(ev) => ev.stopPropagation()}>
                            {!e.risk_level && (
                              <Select onValueChange={(v) => setRiskLevel(e.id, v)}>
                                <SelectTrigger className="w-32 h-9 text-xs">
                                  <SelectValue placeholder="Set Risk" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="critical">🔴 Critical</SelectItem>
                                  <SelectItem value="high">🟠 High</SelectItem>
                                  <SelectItem value="medium">🟡 Medium</SelectItem>
                                  <SelectItem value="low">🟢 Low</SelectItem>
                                </SelectContent>
                              </Select>
                            )}

                            {e.status === 'submitted' && e.risk_level && (
                              <Select onValueChange={(v) => assignVolunteer(e.id, v)}>
                                <SelectTrigger className="w-44 h-9 text-xs">
                                  <SelectValue placeholder="Assign Volunteer" />
                                </SelectTrigger>
                                <SelectContent>
                                  {volunteers
                                    .filter((v) => v.is_available)
                                    .map((v) => (
                                      <SelectItem key={v.id} value={v.id}>
                                        {v.name}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            )}

                            {e.status === 'verified' && (
                              <Button
                                size="sm"
                                onClick={() => dispatchAid(e.id)}
                                className="bg-accent hover:bg-accent/90"
                              >
                                <Truck className="w-4 h-4 mr-1" />
                                Dispatch Aid
                              </Button>
                            )}

                            {e.status === 'aid_dispatched' && (
                              <Button
                                size="sm"
                                onClick={() => completeCase(e.id)}
                                className="bg-success hover:bg-success/90"
                              >
                                <CheckCircle className="w-4 h-4 mr-1" />
                                Mark Complete
                              </Button>
                            )}

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openInMaps(e.latitude, e.longitude)}
                            >
                              <Navigation className="w-4 h-4 mr-1" />
                              Navigate
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    {emergencies.length === 0 && (
                      <div className="text-center py-12 text-muted-foreground">
                        <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-30" />
                        <p>No emergencies reported yet</p>
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="supply-gap">
                <SupplyGapDashboard />
              </TabsContent>

              <TabsContent value="inventory">
                <div className="glass-card p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold flex items-center gap-2">
                      <Package className="w-5 h-5 text-primary" />
                      Inventory Management
                    </h3>
                    <Button 
                      size="sm" 
                      onClick={() => setAddingItem(true)}
                      className="bg-gradient-emergency hover:opacity-90"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add Item
                    </Button>
                  </div>

                  {/* Add New Item Form */}
                  {addingItem && (
                    <div className="mb-4 p-4 border border-primary/20 bg-primary/5 rounded-xl space-y-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-medium text-sm">Add New Item</p>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => setAddingItem(false)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          placeholder="Item name"
                          value={newItem.item_name}
                          onChange={(e) => setNewItem(prev => ({ ...prev, item_name: e.target.value }))}
                          className="col-span-2"
                        />
                        <Select 
                          value={newItem.category} 
                          onValueChange={(v: any) => setNewItem(prev => ({ ...prev, category: v }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Category" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="food">🍚 Food</SelectItem>
                            <SelectItem value="water">💧 Water</SelectItem>
                            <SelectItem value="medical">🏥 Medical</SelectItem>
                            <SelectItem value="shelter">🏕️ Shelter</SelectItem>
                            <SelectItem value="rescue">🚨 Rescue</SelectItem>
                            <SelectItem value="other">📦 Other</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          placeholder="Unit (kg, liters, etc)"
                          value={newItem.unit}
                          onChange={(e) => setNewItem(prev => ({ ...prev, unit: e.target.value }))}
                        />
                        <Input
                          type="number"
                          placeholder="Quantity"
                          value={newItem.quantity || ''}
                          onChange={(e) => setNewItem(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
                        />
                        <Input
                          placeholder="Location"
                          value={newItem.location_address}
                          onChange={(e) => setNewItem(prev => ({ ...prev, location_address: e.target.value }))}
                        />
                      </div>
                      <Button onClick={addInventoryItem} className="w-full bg-success hover:bg-success/90">
                        <Save className="w-4 h-4 mr-2" />
                        Save Item
                      </Button>
                    </div>
                  )}

                  <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar">
                    {inventory.map((item) => (
                      <div key={item.id} className="glass-card p-4 hover:bg-secondary/20 transition-colors">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <p className="font-medium text-lg">{item.item_name}</p>
                            <span className="text-xs uppercase px-2 py-0.5 bg-secondary rounded">
                              {item.category}
                            </span>
                          </div>
                          <div className="text-right">
                            {editingInventory === item.id ? (
                              <div className="flex items-center gap-2">
                                <Input
                                  type="number"
                                  value={editQuantity}
                                  onChange={(e) => setEditQuantity(parseInt(e.target.value) || 0)}
                                  className="w-20 h-8 text-center"
                                />
                                <Button 
                                  size="sm" 
                                  onClick={() => updateInventoryQuantity(item.id, editQuantity)}
                                  className="h-8 bg-success hover:bg-success/90"
                                >
                                  <Save className="w-3 h-3" />
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  onClick={() => setEditingInventory(null)}
                                  className="h-8"
                                >
                                  <X className="w-3 h-3" />
                                </Button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <p className="text-2xl font-bold text-primary">{item.quantity}</p>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setEditingInventory(item.id);
                                    setEditQuantity(item.quantity);
                                  }}
                                  className="h-8"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </Button>
                              </div>
                            )}
                            <p className="text-xs text-muted-foreground">{item.unit}</p>
                          </div>
                        </div>
                        
                        {item.location_address && (
                          <p className="text-sm text-muted-foreground flex items-center gap-1 mb-3">
                            <MapPin className="w-3 h-3" />
                            {item.location_address}
                          </p>
                        )}

                        {/* Quick stock adjustment buttons */}
                        <div className="flex items-center gap-2 pt-2 border-t border-border/50">
                          <span className="text-xs text-muted-foreground">Quick adjust:</span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => adjustStock(item.id, item.quantity, -10)}
                            className="h-7 text-xs"
                          >
                            <Minus className="w-3 h-3 mr-1" />
                            10
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => adjustStock(item.id, item.quantity, -50)}
                            className="h-7 text-xs"
                          >
                            <Minus className="w-3 h-3 mr-1" />
                            50
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => adjustStock(item.id, item.quantity, 50)}
                            className="h-7 text-xs"
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            50
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => adjustStock(item.id, item.quantity, 100)}
                            className="h-7 text-xs"
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            100
                          </Button>
                        </div>
                      </div>
                    ))}
                    {inventory.length === 0 && (
                      <div className="text-center py-12 text-muted-foreground">
                        <Package className="w-12 h-12 mx-auto mb-4 opacity-30" />
                        <p>No inventory items yet</p>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="mt-4"
                          onClick={() => setAddingItem(true)}
                        >
                          <Plus className="w-4 h-4 mr-1" />
                          Add First Item
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Volunteers */}
            <div className="glass-card p-4">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                Volunteers ({volunteers.length})
              </h3>
              <div className="space-y-3 max-h-[200px] overflow-y-auto custom-scrollbar">
                {volunteers.map((v) => (
                  <div key={v.id} className="flex items-center justify-between p-2 rounded-lg bg-secondary/30">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${v.is_available ? 'bg-success' : 'bg-muted'}`} />
                      <span className="text-sm font-medium">{v.name}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {v.is_available ? 'Available' : 'Busy'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Feed */}
            <LiveActivityFeed />
          </div>
        </div>
      </main>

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

              {selectedEmergency.assigned_volunteer_id && (
                <div className="p-4 bg-accent/5 border border-accent/20 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-2">ASSIGNED VOLUNTEER</p>
                  <p className="font-medium">{getVolunteerName(selectedEmergency.assigned_volunteer_id)}</p>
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
                  {selectedEmergency.verified_quantity && (
                    <p className="text-sm mt-1">Verified: {selectedEmergency.verified_quantity} people</p>
                  )}
                </div>
              )}

              <Button
                onClick={() => {
                  openInMaps(selectedEmergency.latitude, selectedEmergency.longitude);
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

export default NGOPortal;
