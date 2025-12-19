import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Users, Building2, Search, MapPin, Clock, AlertTriangle } from 'lucide-react';
import { EmergencyButton } from '@/components/EmergencyButton';
import { EmergencyForm } from '@/components/EmergencyForm';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
const Index = () => {
  const [showForm, setShowForm] = useState(false);
  const [trackingId, setTrackingId] = useState('');
  const [searchId, setSearchId] = useState('');
  const handleSuccess = (id: string) => {
    setTrackingId(id);
    setShowForm(false);
  };
  return <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="glass-card border-0 border-b sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-emergency flex items-center justify-center">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <span className="font-display text-2xl font-bold">RESQ</span>
          </div>
          
          <nav className="hidden md:flex items-center gap-2">
            <Link to="/volunteer" className="nav-tab">
              <Users className="w-4 h-4 inline mr-2" />
              Volunteer
            </Link>
            <Link to="/ngo" className="nav-tab">
              <Building2 className="w-4 h-4 inline mr-2" />
              NGO
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        {!trackingId ? <div className="text-center space-y-8 animate-fade-in">
            <div className="space-y-4">
              <h1 className="font-display text-4xl md:text-6xl font-bold">
                <span className="text-transparent bg-clip-text bg-gradient-emergency">Emergency</span>
                <br />
                Relief Platform
              </h1>
              <p className="text-muted-foreground text-lg max-w-md mx-auto">
                Report emergencies instantly. Get help from verified volunteers and NGOs.
              </p>
            </div>

            <EmergencyButton onClick={() => setShowForm(true)} />

            {/* Track Status */}
            <div className="pt-16 w-full max-w-md mx-auto">
              <div className="glass-card p-4">
                <p className="text-sm text-muted-foreground mb-3 flex items-center gap-2">
                  <Search className="w-4 h-4" />
                  Track your request
                </p>
                <div className="flex gap-2">
                  <Input placeholder="Enter Tracking ID (e.g., RQ00001)" value={searchId} onChange={e => setSearchId(e.target.value)} className="input-emergency" />
                  <Button onClick={() => searchId && setTrackingId(searchId)} variant="secondary">
                    Track
                  </Button>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 max-w-lg mx-auto pt-8">
              <div className="text-center">
                <p className="text-3xl font-display font-bold text-primary">8</p>
                <p className="text-xs text-muted-foreground">Active Cases</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-display font-bold text-success">4</p>
                <p className="text-xs text-muted-foreground">Volunteers</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-display font-bold text-accent">2</p>
                <p className="text-xs text-muted-foreground">NGOs</p>
              </div>
            </div>
          </div> : (/* Success / Tracking View */
      <div className="w-full max-w-md animate-fade-in space-y-6">
            <div className="glass-card p-6 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-success/20 flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-success" />
              </div>
              <h2 className="font-display text-2xl font-bold mb-2">Request Submitted!</h2>
              <p className="text-muted-foreground mb-4">Your tracking ID:</p>
              <p className="text-3xl font-mono font-bold text-primary">{trackingId}</p>
            </div>

            <div className="glass-card p-4">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Status Timeline
              </h3>
              <div className="space-y-0">
                <div className="timeline-item">
                  <p className="font-medium">Submitted</p>
                  <p className="text-sm text-muted-foreground">Just now</p>
                </div>
                <div className="timeline-item opacity-50">
                  <p className="font-medium">Volunteer Assigned</p>
                  <p className="text-sm text-muted-foreground">Pending</p>
                </div>
                <div className="timeline-item opacity-50">
                  <p className="font-medium">Verified</p>
                  <p className="text-sm text-muted-foreground">Pending</p>
                </div>
                <div className="timeline-item opacity-50">
                  <p className="font-medium">Aid Dispatched</p>
                  <p className="text-sm text-muted-foreground">Pending</p>
                </div>
              </div>
            </div>

            <Button variant="outline" className="w-full" onClick={() => setTrackingId('')}>
              Submit Another Request
            </Button>
          </div>)}
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-4">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>Ⓒ SHALINI MUTHUKUAR • Built for Hackathon</p>
        </div>
      </footer>

      {/* Emergency Form Modal */}
      {showForm && <EmergencyForm onClose={() => setShowForm(false)} onSuccess={handleSuccess} />}
    </div>;
};
export default Index;