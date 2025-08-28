import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Contractor, Region } from '@shared/schema';

interface ContractorPriority {
  contractorId: string;
  regionId: string;
  priority: 'low' | 'normal' | 'high';
}

const priorityColors = {
  low: 'bg-gray-100 text-gray-800',
  normal: 'bg-blue-100 text-blue-800',
  high: 'bg-red-100 text-red-800'
};

const priorityLabels = {
  low: 'נמוך',
  normal: 'בינוני', 
  high: 'גבוה'
};

export default function ContractorPriorityMatrix() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [priorities, setPriorities] = useState<ContractorPriority[]>([]);
  const [selectedPriority, setSelectedPriority] = useState<'low' | 'normal' | 'high'>('normal');

  const { data: contractors = [] } = useQuery<Contractor[]>({
    queryKey: ['/api/contractors'],
  });

  const { data: regions = [] } = useQuery<Region[]>({
    queryKey: ['/api/regions'],
  });

  const { data: existingPriorities = [] } = useQuery<ContractorPriority[]>({
    queryKey: ['/api/contractor-priorities'],
  });

  useEffect(() => {
    if (existingPriorities.length > 0) {
      setPriorities(existingPriorities);
    }
  }, [existingPriorities]);

  const savePrioritiesMutation = useMutation({
    mutationFn: async (prioritiesData: ContractorPriority[]) => {
      const response = await apiRequest('POST', '/api/contractor-priorities/bulk', prioritiesData);
      if (!response.ok) {
        throw new Error('Failed to save priorities');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contractor-priorities'] });
      toast({
        title: "עדיפויות נשמרו",
        description: "עדיפויות הקבלנים עודכנו בהצלחה",
      });
    },
    onError: () => {
      toast({
        title: "שגיאה",
        description: "לא ניתן לשמור את העדיפויות",
        variant: "destructive",
      });
    },
  });

  const handleDrop = (result: DropResult) => {
    if (!result.destination) return;

    const { source, destination, draggableId } = result;
    
    // Parse destination (regionId-priority)
    const [regionId, priority] = destination.droppableId.split('-');
    const contractorId = draggableId;
    
    if (!regionId || !priority || !contractorId) return;

    // Remove existing priority for this contractor-region combination
    const newPriorities = priorities.filter(
      p => !(p.contractorId === contractorId && p.regionId === regionId)
    );

    // Add new priority
    newPriorities.push({
      contractorId,
      regionId,
      priority: priority as 'low' | 'normal' | 'high'
    });

    setPriorities(newPriorities);
  };

  const getPriorityForCell = (contractorId: string, regionId: string) => {
    return priorities.find(p => p.contractorId === contractorId && p.regionId === regionId);
  };

  const removePriority = (contractorId: string, regionId: string) => {
    const newPriorities = priorities.filter(
      p => !(p.contractorId === contractorId && p.regionId === regionId)
    );
    setPriorities(newPriorities);
  };

  const savePriorities = () => {
    savePrioritiesMutation.mutate(priorities);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl">מטריצת עדיפויות קבלנים</CardTitle>
          <div className="flex items-center gap-2">
            <Select value={selectedPriority} onValueChange={(value: 'low' | 'normal' | 'high') => setSelectedPriority(value)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">נמוך</SelectItem>
                <SelectItem value="normal">בינוני</SelectItem>
                <SelectItem value="high">גבוה</SelectItem>
              </SelectContent>
            </Select>
            <Button 
              onClick={savePriorities}
              disabled={savePrioritiesMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {savePrioritiesMutation.isPending ? 'שומר...' : 'שמור עדיפויות'}
            </Button>
          </div>
        </div>
        <p className="text-sm text-gray-600">
          גרור קבלנים לתאים כדי להגדיר עדיפות לכל אזור
        </p>
      </CardHeader>
      <CardContent>
        <DragDropContext onDragEnd={handleDrop}>
          {/* Contractors List */}
          <div className="mb-6">
            <h3 className="text-lg font-medium mb-3">קבלנים זמינים</h3>
            <Droppable droppableId="contractors" direction="horizontal">
              {(provided) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className="flex flex-wrap gap-2 p-4 bg-gray-50 rounded-lg min-h-20"
                >
                  {contractors.map((contractor, index) => (
                    <Draggable
                      key={contractor.id}
                      draggableId={contractor.id}
                      index={index}
                    >
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          className={`
                            px-3 py-2 bg-blue-100 text-blue-800 rounded-lg cursor-move
                            ${snapshot.isDragging ? 'opacity-50' : ''}
                            hover:bg-blue-200 transition-colors
                          `}
                        >
                          <div className="font-medium text-sm">{contractor.name}</div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </div>

          {/* Priority Matrix */}
          <div className="grid gap-4">
            <h3 className="text-lg font-medium">מטריצת עדיפויות</h3>
            
            {/* Headers */}
            <div className="grid grid-cols-4 gap-2">
              <div className="font-medium text-center p-2">אזור / קבלן</div>
              {['נמוך', 'בינוני', 'גבוה'].map((priorityLabel) => (
                <div key={priorityLabel} className="font-medium text-center p-2 bg-gray-100 rounded">
                  {priorityLabel}
                </div>
              ))}
            </div>

            {/* Matrix Rows */}
            {regions.map((region) => (
              <div key={region.id} className="grid grid-cols-4 gap-2">
                <div className="font-medium p-2 bg-blue-50 rounded flex items-center">
                  {region.nameHebrew || region.name}
                </div>
                
                {(['low', 'normal', 'high'] as const).map((priority) => (
                  <Droppable
                    key={`${region.id}-${priority}`}
                    droppableId={`${region.id}-${priority}`}
                  >
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`
                          min-h-16 p-2 border-2 border-dashed rounded-lg
                          ${snapshot.isDraggingOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}
                          ${priorityColors[priority]}
                        `}
                      >
                        <div className="flex flex-wrap gap-1">
                          {priorities
                            .filter(p => p.regionId === region.id && p.priority === priority)
                            .map((p) => {
                              const contractor = contractors.find(c => c.id === p.contractorId);
                              return contractor ? (
                                <Badge
                                  key={`${p.contractorId}-${p.regionId}`}
                                  variant="secondary"
                                  className="cursor-pointer"
                                  onClick={() => removePriority(p.contractorId, p.regionId)}
                                >
                                  {contractor.name}
                                  <span className="ml-1">×</span>
                                </Badge>
                              ) : null;
                            })}
                        </div>
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                ))}
              </div>
            ))}
          </div>
        </DragDropContext>
      </CardContent>
    </Card>
  );
}