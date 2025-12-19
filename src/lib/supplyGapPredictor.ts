import { supabase } from '@/integrations/supabase/client';

export interface InventoryItem {
  id: string;
  ngo_id: string;
  item_name: string;
  category: string;
  quantity: number;
  unit: string;
  latitude: number | null;
  longitude: number | null;
  location_address: string | null;
}

export interface Emergency {
  id: string;
  emergency_type: string;
  latitude: number;
  longitude: number;
  location_address: string;
  people_affected: number | null;
  verified_needs: string | null;
  verified_quantity: number | null;
  status: string;
}

export interface SupplyMatch {
  emergency: Emergency;
  matchedInventory: {
    item: InventoryItem;
    distance: number;
    canFulfill: boolean;
    quantityAvailable: number;
  }[];
  totalAvailable: number;
  estimatedNeed: number;
  gap: number;
  gapPercentage: number;
  nearestSupplier: {
    distance: number;
    ngoId: string;
    location: string;
  } | null;
}

export interface SupplyGapSummary {
  category: string;
  totalNeed: number;
  totalAvailable: number;
  gap: number;
  gapPercentage: number;
  affectedEmergencies: number;
  criticalShortage: boolean;
}

// Calculate distance between two coordinates using Haversine formula
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

// Estimate supply need based on emergency type and people affected
function estimateSupplyNeed(emergency: Emergency): number {
  const peopleAffected = emergency.people_affected || 1;
  
  // Use verified quantity if available
  if (emergency.verified_quantity) {
    return emergency.verified_quantity;
  }
  
  // Estimate based on emergency type
  const multipliers: Record<string, number> = {
    food: 3, // 3 meals per person per day
    water: 4, // 4 liters per person per day
    medical: 1, // 1 kit per person
    shelter: 0.25, // 1 shelter per 4 people
    rescue: 1, // 1 rescue unit per person
    other: 1,
  };
  
  const multiplier = multipliers[emergency.emergency_type] || 1;
  return Math.ceil(peopleAffected * multiplier);
}

// Map emergency type to inventory category
function mapEmergencyToCategory(emergencyType: string): string {
  return emergencyType; // They use the same enum values
}

// Find nearest inventory items for an emergency
export async function findNearestInventory(
  emergency: Emergency,
  maxDistance: number = 50 // km
): Promise<SupplyMatch> {
  const category = mapEmergencyToCategory(emergency.emergency_type);
  
  const { data: inventory, error } = await supabase
    .from('inventory')
    .select('*')
    .eq('category', category as any)
    .gt('quantity', 0);

  if (error) {
    console.error('Error fetching inventory:', error);
    throw error;
  }

  const estimatedNeed = estimateSupplyNeed(emergency);
  
  const matchedInventory = (inventory || [])
    .filter(item => item.latitude && item.longitude)
    .map(item => {
      const distance = calculateDistance(
        emergency.latitude,
        emergency.longitude,
        item.latitude!,
        item.longitude!
      );
      return {
        item: item as InventoryItem,
        distance,
        canFulfill: item.quantity >= estimatedNeed,
        quantityAvailable: item.quantity,
      };
    })
    .filter(match => match.distance <= maxDistance)
    .sort((a, b) => a.distance - b.distance);

  const totalAvailable = matchedInventory.reduce((sum, m) => sum + m.quantityAvailable, 0);
  const gap = Math.max(0, estimatedNeed - totalAvailable);

  return {
    emergency,
    matchedInventory,
    totalAvailable,
    estimatedNeed,
    gap,
    gapPercentage: estimatedNeed > 0 ? (gap / estimatedNeed) * 100 : 0,
    nearestSupplier: matchedInventory[0]
      ? {
          distance: matchedInventory[0].distance,
          ngoId: matchedInventory[0].item.ngo_id,
          location: matchedInventory[0].item.location_address || 'Unknown',
        }
      : null,
  };
}

// Calculate supply gaps across all active emergencies
export async function calculateSupplyGaps(): Promise<{
  matches: SupplyMatch[];
  summary: SupplyGapSummary[];
}> {
  // Fetch active emergencies
  const { data: emergencies, error: emergencyError } = await supabase
    .from('emergencies')
    .select('*')
    .in('status', ['submitted', 'volunteer_assigned', 'verified']);

  if (emergencyError) {
    console.error('Error fetching emergencies:', emergencyError);
    throw emergencyError;
  }

  const matches: SupplyMatch[] = [];
  
  // Process each emergency
  for (const emergency of emergencies || []) {
    const match = await findNearestInventory(emergency as Emergency);
    matches.push(match);
  }

  // Calculate summary by category
  const categoryGroups: Record<string, SupplyMatch[]> = {};
  
  for (const match of matches) {
    const category = match.emergency.emergency_type;
    if (!categoryGroups[category]) {
      categoryGroups[category] = [];
    }
    categoryGroups[category].push(match);
  }

  const summary: SupplyGapSummary[] = Object.entries(categoryGroups).map(([category, categoryMatches]) => {
    const totalNeed = categoryMatches.reduce((sum, m) => sum + m.estimatedNeed, 0);
    const totalAvailable = categoryMatches.reduce((sum, m) => sum + m.totalAvailable, 0);
    const gap = Math.max(0, totalNeed - totalAvailable);
    
    return {
      category,
      totalNeed,
      totalAvailable,
      gap,
      gapPercentage: totalNeed > 0 ? (gap / totalNeed) * 100 : 0,
      affectedEmergencies: categoryMatches.length,
      criticalShortage: gap > 0 && (gap / totalNeed) > 0.5,
    };
  });

  return { matches, summary };
}

// Get optimal dispatch recommendation
export async function getDispatchRecommendation(emergencyId: string): Promise<{
  recommendedItems: {
    inventoryId: string;
    itemName: string;
    quantity: number;
    distance: number;
    ngoLocation: string;
  }[];
  totalDistance: number;
  canFullyFulfill: boolean;
}> {
  const { data: emergency, error } = await supabase
    .from('emergencies')
    .select('*')
    .eq('id', emergencyId)
    .single();

  if (error || !emergency) {
    throw new Error('Emergency not found');
  }

  const match = await findNearestInventory(emergency as Emergency);
  
  let remainingNeed = match.estimatedNeed;
  const recommendedItems: {
    inventoryId: string;
    itemName: string;
    quantity: number;
    distance: number;
    ngoLocation: string;
  }[] = [];

  // Greedy algorithm: pick from nearest inventory first
  for (const inv of match.matchedInventory) {
    if (remainingNeed <= 0) break;
    
    const quantityToTake = Math.min(remainingNeed, inv.quantityAvailable);
    
    recommendedItems.push({
      inventoryId: inv.item.id,
      itemName: inv.item.item_name,
      quantity: quantityToTake,
      distance: inv.distance,
      ngoLocation: inv.item.location_address || 'Unknown',
    });
    
    remainingNeed -= quantityToTake;
  }

  const totalDistance = recommendedItems.reduce((sum, item) => sum + item.distance, 0);

  return {
    recommendedItems,
    totalDistance,
    canFullyFulfill: remainingNeed <= 0,
  };
}
