import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SubRegion, Region } from "@shared/schema";

interface ColorMapLegendProps {
  subRegions: SubRegion[];
  regions: Region[];
  colorMode: 'region' | 'subregion';
  onColorModeChange: (mode: 'region' | 'subregion') => void;
  onSubRegionClick?: (subRegionId: string) => void;
  onRegionClick?: (regionId: string) => void;
}

export default function ColorMapLegend({
  subRegions,
  regions,
  colorMode,
  onColorModeChange,
  onSubRegionClick,
  onRegionClick
}: ColorMapLegendProps) {
  
  const regionColorMap = {
    'region-south': '#FF6B6B',
    'region-north': '#4ECDC4', 
    'region-center': '#45B7D1'
  };

  const getRegionName = (regionId: string) => {
    const region = regions.find(r => r.id === regionId);
    return region?.nameHebrew || regionId;
  };

  const getSettlementCount = (itemId: string) => {
    // This would need to be passed from parent or calculated
    return Math.floor(Math.random() * 20) + 1; // Placeholder
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">מפת צבעים</CardTitle>
          
          {/* Mode Toggle */}
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            <Button 
              variant={colorMode === 'region' ? 'default' : 'ghost'} 
              size="sm"
              onClick={() => onColorModeChange('region')}
              className="text-xs"
            >
              אזורים
            </Button>
            <Button 
              variant={colorMode === 'subregion' ? 'default' : 'ghost'} 
              size="sm"
              onClick={() => onColorModeChange('subregion')}
              className="text-xs"
            >
              תת-אזורים
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        {colorMode === 'region' ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600 mb-3">לחץ על אזור לסינון:</p>
            {Object.entries(regionColorMap).map(([regionId, color]) => (
              <div 
                key={regionId} 
                className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all hover:shadow-md ${
                  onRegionClick ? 'hover:bg-gray-50' : ''
                }`}
                onClick={() => onRegionClick?.(regionId)}
              >
                <div className="flex items-center">
                  <div 
                    className="w-4 h-4 rounded-full mr-3 border-2 border-white shadow-sm"
                    style={{ backgroundColor: color }}
                  />
                  <div>
                    <div className="font-medium">{getRegionName(regionId)}</div>
                    <div className="text-xs text-gray-500">
                      {getSettlementCount(regionId)} יישובים
                    </div>
                  </div>
                </div>
                <Badge variant="outline" style={{ borderColor: color, color }}>
                  {regionId.split('-')[1]}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            <p className="text-sm text-gray-600 mb-3">לחץ על תת-אזור לסינון:</p>
            {subRegions.map((subRegion) => (
              <div 
                key={subRegion.id} 
                className={`flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-all hover:shadow-sm ${
                  onSubRegionClick ? 'hover:bg-gray-50' : ''
                }`}
                onClick={() => onSubRegionClick?.(subRegion.id)}
              >
                <div className="flex items-center">
                  <div 
                    className="w-3 h-3 rounded-full mr-2 border border-white shadow-sm"
                    style={{ backgroundColor: subRegion.color }}
                  />
                  <div>
                    <div className="text-sm font-medium" title={subRegion.nameHebrew}>
                      {(() => {
                        const cleanName = subRegion.nameHebrew.replace('תת-אזור', '').replace('-', '').trim();
                        return cleanName.length > 25 
                          ? `${cleanName.substring(0, 22)}...` 
                          : cleanName;
                      })()}
                    </div>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs">
                  {getSettlementCount(subRegion.id)}
                </Badge>
              </div>
            ))}
          </div>
        )}
        
        {/* Statistics */}
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <div className="text-lg font-bold text-blue-600">{regions.length}</div>
              <div className="text-xs text-gray-500">אזורים</div>
            </div>
            <div>
              <div className="text-lg font-bold text-green-600">{subRegions.length}</div>
              <div className="text-xs text-gray-500">תת-אזורים</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}