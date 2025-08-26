import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import ExcelUpload from "@/components/excel-upload";
import DistanceCalculator from "@/components/distance-calculator";
import SettlementModal from "@/components/settlement-modal";
import { Settlement, SubRegion, Region } from "@shared/schema";

export default function MapView() {
  const { user } = useAuth();
  const [selectedRegion, setSelectedRegion] = useState<string>("all");
  const [selectedSubRegion, setSelectedSubRegion] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedSettlement, setSelectedSettlement] = useState<Settlement | null>(null);

  const { data: regions } = useQuery<Region[]>({
    queryKey: ['/api/regions'],
  });

  const { data: subRegions } = useQuery<SubRegion[]>({
    queryKey: ['/api/sub-regions', selectedRegion],
    queryFn: ({ queryKey }) => {
      const [base, regionId] = queryKey;
      const url = regionId ? `${base}?regionId=${regionId}` : base;
      return fetch(url, { credentials: "include" }).then(res => res.json());
    },
  });

  const { data: settlements, isLoading, error } = useQuery({
    queryKey: ['/api/settlements', selectedRegion, selectedSubRegion, searchTerm],
    queryFn: ({ queryKey }) => {
      const [base, regionId, subRegionId, search] = queryKey;
      const params = new URLSearchParams();
      if (regionId && regionId !== 'all') params.append('regionId', regionId as string);
      if (subRegionId && subRegionId !== 'all') params.append('subRegionId', subRegionId as string);
      if (search) params.append('search', search as string);
      
      const url = params.toString() ? `${base}?${params}` : base;
      console.log('Fetching settlements from:', url);
      return fetch(url, { credentials: "include" })
        .then(res => {
          console.log('Settlements response status:', res.status);
          return res.json();
        })
        .then(data => {
          console.log('Settlements data:', data);
          return data;
        });
    },
  });

  // Create a color mapping for sub-regions
  const subRegionColorMap = subRegions?.reduce((acc: Record<string, string>, subRegion: SubRegion) => {
    acc[subRegion.id] = subRegion.color;
    return acc;
  }, {}) || {};

  const filteredSettlements = settlements || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* Left Panel: Controls and Data */}
      <div className="lg:col-span-1 space-y-6">
        
        {/* File Upload Section (Admin Only) */}
        {user?.role === 'admin' && (
          <ExcelUpload />
        )}
        
        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <i className="fas fa-filter text-blue-600 mr-2"></i>
              סינון נתונים
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">אזור</label>
              <Select value={selectedRegion} onValueChange={setSelectedRegion}>
                <SelectTrigger data-testid="select-region">
                  <SelectValue placeholder="כל האזורים" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל האזורים</SelectItem>
                  {regions?.map((region: any) => (
                    <SelectItem key={region.id} value={region.id}>
                      {region.nameHebrew}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">תת-אזור</label>
              <Select value={selectedSubRegion} onValueChange={setSelectedSubRegion}>
                <SelectTrigger data-testid="select-subregion">
                  <SelectValue placeholder="כל תתי האזורים" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל תתי האזורים</SelectItem>
                  {subRegions?.map((subRegion: SubRegion) => (
                    <SelectItem key={subRegion.id} value={subRegion.id}>
                      {subRegion.nameHebrew}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">חיפוש יישוב</label>
              <div className="relative">
                <Input
                  type="text"
                  placeholder="הקלד שם יישוב..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pr-10"
                  data-testid="input-search-settlement"
                />
                <i className="fas fa-search absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
              </div>
            </div>
          </CardContent>
        </Card>
        
        {/* Distance Calculator */}
        <DistanceCalculator settlements={filteredSettlements} />
      </div>
      
      {/* Right Panel: Map and Data */}
      <div className="lg:col-span-2 space-y-6">
        
        {/* Map Container */}
        <Card>
          <CardHeader className="bg-gray-50 border-b">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center">
                <i className="fas fa-map text-blue-600 mr-2"></i>
                מפת יישובים
              </CardTitle>
              
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" title="מרכז המפה">
                  <i className="fas fa-crosshairs"></i>
                </Button>
                <Button variant="ghost" size="sm" title="זום אין">
                  <i className="fas fa-search-plus"></i>
                </Button>
                <Button variant="ghost" size="sm" title="זום אאוט">
                  <i className="fas fa-search-minus"></i>
                </Button>
              </div>
            </div>
            
            {/* Sub-region Legend */}
            {subRegions && subRegions.length > 0 && (
              <div className="mt-3">
                <p className="text-sm font-medium text-gray-700 mb-2">צבעי תתי אזורים:</p>
                <div className="flex flex-wrap gap-2">
                  {subRegions.map((subRegion: SubRegion) => (
                    <Badge key={subRegion.id} variant="outline" className="flex items-center gap-1">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: subRegion.color }}
                      ></div>
                      {subRegion.nameHebrew}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardHeader>
          
          <CardContent className="p-0">
            {/* Map Display */}
            <div className="relative bg-gradient-to-br from-blue-100 to-blue-200 h-96 flex items-center justify-center">
              <div className="text-center text-gray-600">
                <i className="fas fa-map-marked-alt text-6xl mb-4"></i>
                <p className="text-lg font-medium">מפה אינטראקטיבית</p>
                <p className="text-sm">Google Maps API Integration</p>
              </div>
              
              {/* Sample Settlement Markers */}
              {filteredSettlements.slice(0, 5).map((settlement: Settlement, index: number) => {
                const positions = [
                  { top: '30%', left: '40%' },
                  { top: '45%', left: '55%' },
                  { top: '25%', left: '35%' },
                  { top: '60%', left: '45%' },
                  { top: '35%', left: '65%' },
                ];
                const position = positions[index] || positions[0];
                const color = subRegionColorMap[settlement.subRegionId] || '#3B82F6';
                
                return (
                  <div
                    key={settlement.id}
                    className="absolute cursor-pointer transform -translate-x-1/2 -translate-y-1/2 hover:scale-110 transition-transform"
                    style={position}
                    onClick={() => setSelectedSettlement(settlement)}
                    data-testid={`marker-${settlement.id}`}
                  >
                    <div 
                      className="w-4 h-4 rounded-full border-2 border-white shadow-lg"
                      style={{ backgroundColor: color }}
                    ></div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
        
        {/* Settlements Table */}
        <Card>
          <CardHeader className="bg-gray-50 border-b">
            <CardTitle className="flex items-center">
              <i className="fas fa-table text-blue-600 mr-2"></i>
              פרטי יישובים
              {filteredSettlements.length > 0 && (
                <Badge variant="secondary" className="mr-2">
                  {filteredSettlements.length}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-8 text-center">
                <i className="fas fa-spinner fa-spin text-2xl text-blue-600 mb-4"></i>
                <p>טוען נתונים...</p>
              </div>
            ) : filteredSettlements.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <i className="fas fa-search text-4xl mb-4"></i>
                <p className="text-lg font-medium">לא נמצאו יישובים</p>
                <p className="text-sm">נסה לשנות את הפילטרים או החיפוש</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">יישוב</TableHead>
                      <TableHead className="text-right">אזור</TableHead>
                      <TableHead className="text-right">תת-אזור</TableHead>
                      <TableHead className="text-right">ימי הגעה</TableHead>
                      <TableHead className="text-right">סלוטים</TableHead>
                      <TableHead className="text-right">פעולות</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSettlements.map((settlement: Settlement) => {
                      const subRegion = subRegions?.find((sr: SubRegion) => sr.id === settlement.subRegionId);
                      const region = regions?.find((r: any) => r.id === settlement.regionId);
                      
                      return (
                        <TableRow key={settlement.id} className="hover:bg-gray-50">
                          <TableCell className="font-medium" data-testid={`settlement-name-${settlement.id}`}>
                            {settlement.nameHebrew || settlement.name}
                          </TableCell>
                          <TableCell>
                            {region?.nameHebrew || region?.name || '-'}
                          </TableCell>
                          <TableCell>
                            {subRegion && (
                              <div className="flex items-center gap-2">
                                <div 
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: subRegion.color }}
                                ></div>
                                {subRegion.nameHebrew}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            {settlement.arrivalDays || '-'}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {settlement.availableSlots}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedSettlement(settlement)}
                                data-testid={`button-view-${settlement.id}`}
                              >
                                <i className="fas fa-eye text-blue-600"></i>
                              </Button>
                              {user?.role === 'admin' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  data-testid={`button-edit-${settlement.id}`}
                                >
                                  <i className="fas fa-edit text-orange-600"></i>
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Settlement Details Modal */}
      {selectedSettlement && (
        <SettlementModal
          settlement={selectedSettlement}
          onClose={() => setSelectedSettlement(null)}
        />
      )}
    </div>
  );
}
