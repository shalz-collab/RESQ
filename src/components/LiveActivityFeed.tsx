import { useState, useEffect } from 'react';
import { Activity, AlertTriangle, CheckCircle, Truck, UserCheck, Bell } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow } from 'date-fns';

interface ActivityEvent {
  id: string;
  type: 'new_emergency' | 'volunteer_assigned' | 'verified' | 'aid_dispatched' | 'completed';
  tracking_id: string;
  emergency_type: string;
  location: string;
  timestamp: Date;
  details?: string;
}

export const LiveActivityFeed = () => {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [isLive, setIsLive] = useState(true);

  useEffect(() => {
    // Fetch recent emergencies on mount
    fetchRecentActivity();

    // Subscribe to realtime changes
    const channel = supabase
      .channel('activity-feed')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'emergencies',
        },
        (payload) => {
          console.log('Realtime update:', payload);
          handleRealtimeUpdate(payload);
        }
      )
      .subscribe((status) => {
        setIsLive(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchRecentActivity = async () => {
    const { data } = await supabase
      .from('emergencies')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(10);

    if (data) {
      const activityEvents: ActivityEvent[] = data.map((e) => ({
        id: e.id,
        type: getEventType(e.status),
        tracking_id: e.tracking_id,
        emergency_type: e.emergency_type,
        location: e.location_address?.slice(0, 30) + '...',
        timestamp: new Date(e.updated_at || e.created_at),
        details: e.description?.slice(0, 50),
      }));
      setEvents(activityEvents);
    }
  };

  const handleRealtimeUpdate = (payload: any) => {
    const e = payload.new || payload.old;
    if (!e) return;

    const newEvent: ActivityEvent = {
      id: `${e.id}-${Date.now()}`,
      type: payload.eventType === 'INSERT' ? 'new_emergency' : getEventType(e.status),
      tracking_id: e.tracking_id,
      emergency_type: e.emergency_type,
      location: e.location_address?.slice(0, 30) + '...',
      timestamp: new Date(),
      details: e.description?.slice(0, 50),
    };

    setEvents((prev) => [newEvent, ...prev.slice(0, 9)]);
  };

  const getEventType = (status: string): ActivityEvent['type'] => {
    switch (status) {
      case 'volunteer_assigned':
        return 'volunteer_assigned';
      case 'verified':
        return 'verified';
      case 'aid_dispatched':
        return 'aid_dispatched';
      case 'completed':
        return 'completed';
      default:
        return 'new_emergency';
    }
  };

  const getEventIcon = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'new_emergency':
        return <AlertTriangle className="w-4 h-4 text-primary" />;
      case 'volunteer_assigned':
        return <UserCheck className="w-4 h-4 text-blue-400" />;
      case 'verified':
        return <CheckCircle className="w-4 h-4 text-accent" />;
      case 'aid_dispatched':
        return <Truck className="w-4 h-4 text-purple-400" />;
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-success" />;
    }
  };

  const getEventLabel = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'new_emergency':
        return 'New Request';
      case 'volunteer_assigned':
        return 'Volunteer Assigned';
      case 'verified':
        return 'Verified';
      case 'aid_dispatched':
        return 'Aid Dispatched';
      case 'completed':
        return 'Completed';
    }
  };

  const getEventColor = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'new_emergency':
        return 'border-l-primary';
      case 'volunteer_assigned':
        return 'border-l-blue-400';
      case 'verified':
        return 'border-l-accent';
      case 'aid_dispatched':
        return 'border-l-purple-400';
      case 'completed':
        return 'border-l-success';
    }
  };

  return (
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Activity className="w-5 h-5 text-primary" />
          Live Activity
        </h3>
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${isLive ? 'bg-success animate-pulse' : 'bg-muted'}`}
          />
          <span className="text-xs text-muted-foreground">{isLive ? 'Live' : 'Connecting...'}</span>
        </div>
      </div>

      <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar">
        {events.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Waiting for activity...</p>
          </div>
        ) : (
          events.map((event) => (
            <div
              key={event.id}
              className={`p-3 bg-secondary/30 rounded-lg border-l-2 ${getEventColor(event.type)} animate-fade-in`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">{getEventIcon(event.type)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{getEventLabel(event.type)}</span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatDistanceToNow(event.timestamp, { addSuffix: true })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-mono text-xs text-primary">{event.tracking_id}</span>
                    <span className="text-xs uppercase text-muted-foreground">{event.emergency_type}</span>
                  </div>
                  {event.location && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">{event.location}</p>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
