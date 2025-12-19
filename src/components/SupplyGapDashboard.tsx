import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertTriangle, Package, MapPin, TrendingDown, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { calculateSupplyGaps, SupplyMatch, SupplyGapSummary } from '@/lib/supplyGapPredictor';
import { toast } from 'sonner';

export function SupplyGapDashboard() {
  const [matches, setMatches] = useState<SupplyMatch[]>([]);
  const [summary, setSummary] = useState<SupplyGapSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const result = await calculateSupplyGaps();
      setMatches(result.matches);
      setSummary(result.summary);
    } catch (error) {
      console.error('Failed to load supply gap data:', error);
      toast.error('Failed to load supply gap data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      food: '🍚',
      water: '💧',
      medical: '🏥',
      shelter: '🏠',
      rescue: '🚨',
      other: '📦',
    };
    return icons[category] || '📦';
  };

  const getGapSeverity = (percentage: number): 'default' | 'secondary' | 'destructive' | 'outline' => {
    if (percentage >= 50) return 'destructive';
    if (percentage >= 25) return 'secondary';
    return 'default';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingDown className="w-6 h-6 text-primary" />
            Supply Gap Predictor
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            Real-time analysis of supply shortfalls across active emergencies
          </p>
        </div>
        <Button onClick={loadData} disabled={loading} variant="outline" size="sm">
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {summary.map((item) => (
          <Card key={item.category} className="glass-card border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="text-2xl">{getCategoryIcon(item.category)}</span>
                  <span className="capitalize">{item.category}</span>
                </span>
                {item.criticalShortage && (
                  <Badge variant="destructive" className="animate-pulse">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Critical
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Supply Coverage</span>
                  <span className="font-medium">
                    {item.totalAvailable} / {item.totalNeed} units
                  </span>
                </div>
                <Progress
                  value={Math.min(100, ((item.totalAvailable / item.totalNeed) * 100) || 0)}
                  className="h-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="bg-muted/50 rounded-lg p-2">
                  <p className="text-muted-foreground">Gap</p>
                  <p className="font-bold text-lg text-destructive">
                    {item.gap} units
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-2">
                  <p className="text-muted-foreground">Emergencies</p>
                  <p className="font-bold text-lg">{item.affectedEmergencies}</p>
                </div>
              </div>

              <Badge variant={getGapSeverity(item.gapPercentage)} className="w-full justify-center">
                {item.gapPercentage.toFixed(0)}% Shortfall
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Detailed Matches */}
      <Card className="glass-card border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            Emergency-Inventory Matching
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : matches.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No active emergencies to analyze
            </p>
          ) : (
            <div className="space-y-3">
              {matches.slice(0, 10).map((match) => (
                <div
                  key={match.emergency.id}
                  className="bg-muted/30 rounded-lg p-4 border border-border/50"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-lg">
                          {getCategoryIcon(match.emergency.emergency_type)}
                        </span>
                        <span className="font-medium capitalize">
                          {match.emergency.emergency_type} Emergency
                        </span>
                        <Badge variant={match.gap > 0 ? 'destructive' : 'default'} className="text-xs">
                          {match.gap > 0 ? `Gap: ${match.gap}` : 'Covered'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {match.emergency.location_address}
                      </p>
                    </div>

                    <div className="text-right text-sm">
                      <p className="text-muted-foreground">Need / Available</p>
                      <p className="font-bold">
                        {match.estimatedNeed} / {match.totalAvailable}
                      </p>
                      {match.nearestSupplier && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Nearest: {match.nearestSupplier.distance.toFixed(1)}km
                        </p>
                      )}
                    </div>
                  </div>

                  {match.matchedInventory.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border/50">
                      <p className="text-xs text-muted-foreground mb-2">Available Sources:</p>
                      <div className="flex flex-wrap gap-2">
                        {match.matchedInventory.slice(0, 3).map((inv, idx) => (
                          <Badge key={idx} variant="outline" className="text-xs">
                            {inv.quantityAvailable} units @ {inv.distance.toFixed(1)}km
                          </Badge>
                        ))}
                        {match.matchedInventory.length > 3 && (
                          <Badge variant="outline" className="text-xs">
                            +{match.matchedInventory.length - 3} more
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
