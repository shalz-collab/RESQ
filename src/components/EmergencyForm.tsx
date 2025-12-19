import { useState, useEffect } from 'react';
import { MapPin, Send, User, Phone, AlertCircle, X, Loader2, Crosshair, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { getCurrentPosition, Coordinates } from '@/lib/navigation';

const EMERGENCY_TYPES = [
  { value: 'rescue', label: '🚨 Rescue', description: 'People trapped, stranded' },
  { value: 'medical', label: '🏥 Medical', description: 'Medical emergency' },
  { value: 'food', label: '🍚 Food', description: 'Food supplies needed' },
  { value: 'water', label: '💧 Water', description: 'Clean water needed' },
  { value: 'shelter', label: '🏠 Shelter', description: 'Temporary shelter' },
  { value: 'other', label: '📋 Other', description: 'Other emergency' },
];

interface EmergencyFormProps {
  onClose: () => void;
  onSuccess: (trackingId: string) => void;
}

export const EmergencyForm = ({ onClose, onSuccess }: EmergencyFormProps) => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationDetected, setLocationDetected] = useState(false);
  const [formData, setFormData] = useState({
    emergency_type: '',
    location_address: '',
    latitude: 13.0827,
    longitude: 80.2707, // Default to Chennai
    description: '',
    reporter_name: '',
    reporter_phone: '',
    people_affected: 1,
  });

  // Auto-detect location on mount
  useEffect(() => {
    handleLocationDetect();
  }, []);

  const handleTypeSelect = (type: string) => {
    setFormData((prev) => ({ ...prev, emergency_type: type }));
    setStep(2);
  };

  const handleLocationDetect = async () => {
    setLocationLoading(true);
    try {
      const coords = await getCurrentPosition();
      setFormData((prev) => ({
        ...prev,
        latitude: coords.latitude,
        longitude: coords.longitude,
      }));
      setLocationDetected(true);
      
      // Try to get address from coordinates using reverse geocoding
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}`
        );
        const data = await response.json();
        if (data.display_name) {
          setFormData((prev) => ({
            ...prev,
            location_address: data.display_name.slice(0, 200),
          }));
        }
      } catch {
        // Reverse geocoding failed, user will enter manually
      }

      toast({
        title: 'Location Detected',
        description: 'Your GPS coordinates have been captured',
      });
    } catch (error: any) {
      toast({
        title: 'Location Error',
        description: error.message || 'Could not detect location. Please enter manually.',
        variant: 'destructive',
      });
    } finally {
      setLocationLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.location_address || !formData.emergency_type) {
      toast({
        title: 'Missing Information',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    try {
      const insertData = {
        emergency_type: formData.emergency_type as 'food' | 'water' | 'medical' | 'shelter' | 'rescue' | 'other',
        location_address: formData.location_address,
        latitude: formData.latitude,
        longitude: formData.longitude,
        description: formData.description || null,
        reporter_name: formData.reporter_name || null,
        reporter_phone: formData.reporter_phone || null,
        people_affected: formData.people_affected,
        tracking_id: 'RQ' + Math.floor(10000 + Math.random() * 90000).toString(),
      };

      const { data, error } = await supabase
        .from('emergencies')
        .insert([insertData])
        .select('tracking_id')
        .single();

      if (error) throw error;

      toast({
        title: 'Request Submitted!',
        description: `Tracking ID: ${data?.tracking_id}`,
      });

      onSuccess(data?.tracking_id || '');
    } catch (error: any) {
      toast({
        title: 'Submission Failed',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
      <div className="glass-card w-full max-w-lg max-h-[90vh] overflow-y-auto animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-primary" />
            <h2 className="font-display text-xl font-bold">Emergency Request</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-secondary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-2 p-4">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-2 rounded-full transition-all ${
                s === step ? 'bg-primary w-8' : s < step ? 'bg-success w-2' : 'bg-muted w-2'
              }`}
            />
          ))}
        </div>

        <div className="p-4 space-y-4">
          {/* Step 1: Emergency Type */}
          {step === 1 && (
            <div className="space-y-4 animate-fade-in">
              <h3 className="font-semibold text-lg text-center">What type of emergency?</h3>
              <div className="grid grid-cols-2 gap-3">
                {EMERGENCY_TYPES.map((type) => (
                  <button
                    key={type.value}
                    onClick={() => handleTypeSelect(type.value)}
                    className="glass-card p-4 text-left hover:border-primary/50 transition-all hover:scale-[1.02] glow-effect"
                  >
                    <p className="font-semibold text-lg">{type.label}</p>
                    <p className="text-sm text-muted-foreground">{type.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Location */}
          {step === 2 && (
            <div className="space-y-4 animate-fade-in">
              <h3 className="font-semibold text-lg text-center">Where do you need help?</h3>

              <Button
                variant="outline"
                onClick={handleLocationDetect}
                disabled={locationLoading}
                className={`w-full h-14 border-dashed transition-all ${
                  locationDetected
                    ? 'border-success bg-success/10 text-success'
                    : 'border-primary/50 hover:bg-primary/10'
                }`}
              >
                {locationLoading ? (
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                ) : locationDetected ? (
                  <CheckCircle className="w-5 h-5 mr-2" />
                ) : (
                  <Crosshair className="w-5 h-5 mr-2" />
                )}
                {locationLoading
                  ? 'Detecting Location...'
                  : locationDetected
                  ? 'Location Detected!'
                  : 'Detect My Location'}
              </Button>

              {locationDetected && (
                <div className="p-3 bg-secondary/50 rounded-lg text-center">
                  <p className="text-xs text-muted-foreground">
                    GPS: {formData.latitude.toFixed(4)}, {formData.longitude.toFixed(4)}
                  </p>
                </div>
              )}

              <div className="relative">
                <div className="absolute inset-x-0 top-1/2 border-t border-border" />
                <p className="relative text-center text-sm text-muted-foreground bg-card px-4 w-fit mx-auto">
                  and describe the location
                </p>
              </div>

              <Textarea
                placeholder="Enter complete address (Street, Area, Landmark, City)"
                value={formData.location_address}
                onChange={(e) => setFormData((prev) => ({ ...prev, location_address: e.target.value }))}
                className="input-emergency min-h-[100px]"
              />

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                  Back
                </Button>
                <Button
                  onClick={() => setStep(3)}
                  disabled={!formData.location_address}
                  className="flex-1 bg-gradient-emergency hover:opacity-90"
                >
                  Next
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Details */}
          {step === 3 && (
            <div className="space-y-4 animate-fade-in">
              <h3 className="font-semibold text-lg text-center">Additional Details</h3>

              <Textarea
                placeholder="Describe the emergency situation..."
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                className="input-emergency min-h-[80px]"
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground mb-1 block">Your Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Name"
                      value={formData.reporter_name}
                      onChange={(e) => setFormData((prev) => ({ ...prev, reporter_name: e.target.value }))}
                      className="input-emergency pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1 block">Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="+91"
                      value={formData.reporter_phone}
                      onChange={(e) => setFormData((prev) => ({ ...prev, reporter_phone: e.target.value }))}
                      className="input-emergency pl-10"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm text-muted-foreground mb-1 block">People Affected</label>
                <Input
                  type="number"
                  min={1}
                  value={formData.people_affected}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, people_affected: parseInt(e.target.value) || 1 }))
                  }
                  className="input-emergency w-32"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
                  Back
                </Button>
                <Button onClick={handleSubmit} disabled={loading} className="flex-1 btn-emergency">
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Submitting...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Send className="w-4 h-4" />
                      Submit Request
                    </span>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
