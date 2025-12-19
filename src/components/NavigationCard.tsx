import { useState, useEffect } from 'react';
import { Navigation, MapPin, Clock, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Coordinates,
  calculateDistance,
  formatDistance,
  estimateETA,
  openNavigation,
  getCurrentPosition,
} from '@/lib/navigation';

interface NavigationCardProps {
  destination: Coordinates;
  destinationLabel?: string;
  showDetails?: boolean;
  className?: string;
}

export const NavigationCard = ({
  destination,
  destinationLabel,
  showDetails = true,
  className = '',
}: NavigationCardProps) => {
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchUserLocation();
  }, []);

  useEffect(() => {
    if (userLocation && destination) {
      const dist = calculateDistance(userLocation, destination);
      setDistance(dist);
    }
  }, [userLocation, destination]);

  const fetchUserLocation = async () => {
    setLoading(true);
    setError(null);
    try {
      const coords = await getCurrentPosition();
      setUserLocation(coords);
    } catch (err: any) {
      setError(err.message || 'Unable to get location');
      // Use default Chennai location as fallback for demo
      setUserLocation({ latitude: 13.0827, longitude: 80.2707 });
    } finally {
      setLoading(false);
    }
  };

  const handleNavigate = () => {
    openNavigation(destination, userLocation || undefined);
  };

  return (
    <div className={`glass-card p-4 ${className}`}>
      {showDetails && (
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium">{destinationLabel || 'Destination'}</span>
          </div>
          {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
        </div>
      )}

      {distance !== null && (
        <div className="flex items-center gap-6 mb-3">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-accent" />
            <span className="text-lg font-bold">{formatDistance(distance)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-success" />
            <span className="text-lg font-bold">{estimateETA(distance)}</span>
          </div>
        </div>
      )}

      {error && !distance && (
        <p className="text-xs text-muted-foreground mb-3">{error}</p>
      )}

      <Button
        onClick={handleNavigate}
        className="w-full bg-gradient-emergency hover:opacity-90"
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
        ) : (
          <Navigation className="w-4 h-4 mr-2" />
        )}
        Open in Google Maps
        <ExternalLink className="w-3 h-3 ml-2" />
      </Button>
    </div>
  );
};
