import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CoordinationService } from './coordination';

// Sample data used across tests
const contractors = [
  {
    id: 'c1',
    name: 'Contractor One',
    isActive: true,
    priority: 'high',
    rating: 5,
    regionId: 'north',
    maxTravelMinutes: 40,
    specialties: ['electric'],
    workingHours: '08:00-17:00',
  },
  {
    id: 'c2',
    name: 'Contractor Two',
    isActive: true,
    priority: 'normal',
    rating: 4,
    regionId: 'north',
    maxTravelMinutes: 40,
    specialties: ['electric'],
    workingHours: '08:00-17:00',
  },
];

const faultType = { name: 'Electric', slaDays: 5 };
const settlement = { regionId: 'north', address: 'A' };
const existingAppointments: any[] = [];

describe('generateSmartRecommendations', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('delegates to getOptimalRecommendations when no preferred date', async () => {
    const stub = [{ id: 'r1', contractorId: 'c1' }];
    const spy = vi
      .spyOn(CoordinationService as any, 'getOptimalRecommendations')
      .mockResolvedValue(stub);

    const result = await CoordinationService.generateSmartRecommendations(
      's1',
      'f1',
      null,
      contractors,
      faultType,
      settlement,
      existingAppointments,
    );

    expect(spy).toHaveBeenCalledOnce();
    expect(result).toEqual(stub);
  });

  it('delegates to getRecommendationsForSpecificDate when preferred date provided', async () => {
    const stub = [{ id: 'r2', contractorId: 'c1' }];
    const spy = vi
      .spyOn(CoordinationService as any, 'getRecommendationsForSpecificDate')
      .mockResolvedValue(stub);

    const result = await CoordinationService.generateSmartRecommendations(
      's1',
      'f1',
      '2024-01-02',
      contractors,
      faultType,
      settlement,
      existingAppointments,
    );

    expect(spy).toHaveBeenCalledOnce();
    expect(result).toEqual(stub);
  });
});

describe('getOptimalRecommendations', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-01'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns recommendations for available contractors within SLA', async () => {
    vi
      .spyOn(CoordinationService as any, 'calculateTravelDistance')
      .mockResolvedValue({ travelMinutes: 30, distance: '10km' });

    vi
      .spyOn(CoordinationService as any, 'findOptimalDayForContractor')
      .mockImplementation((contractor: any) => {
        if (contractor.id === 'c1') {
          return {
            date: '2024-01-02',
            timeSlot: '08:00-10:00',
            score: 80,
            reason: 'test',
            type: 'optimized_schedule',
            utilization: 70,
          };
        }
        return {
          date: '2024-01-03',
          timeSlot: '10:00-12:00',
          score: 70,
          reason: 'test',
          type: 'first_available',
          utilization: 60,
        };
      });

    vi
      .spyOn(CoordinationService as any, 'requiresManagerApproval')
      .mockReturnValue(false);

    const result = await (CoordinationService as any).getOptimalRecommendations(
      's1',
      'f1',
      contractors,
      faultType,
      settlement,
      existingAppointments,
    );

    expect(result).toHaveLength(2);
    expect(result[0].contractorId).toBe('c1');
    expect(result[1].contractorId).toBe('c2');
  });

  it('filters out contractors needing approval or without availability', async () => {
    vi
      .spyOn(CoordinationService as any, 'calculateTravelDistance')
      .mockResolvedValue({ travelMinutes: 30, distance: '10km' });

    vi
      .spyOn(CoordinationService as any, 'findOptimalDayForContractor')
      .mockImplementation((contractor: any) => {
        if (contractor.id === 'c1') {
          return {
            date: '2024-01-02',
            timeSlot: '08:00-10:00',
            score: 80,
            reason: 'test',
            type: 'optimized_schedule',
            utilization: 70,
          };
        }
        return null;
      });

    vi
      .spyOn(CoordinationService as any, 'requiresManagerApproval')
      .mockImplementation((contractor: any) => contractor.id !== 'c1');

    const result = await (CoordinationService as any).getOptimalRecommendations(
      's1',
      'f1',
      contractors,
      faultType,
      settlement,
      existingAppointments,
    );

    expect(result).toHaveLength(1);
    expect(result[0].contractorId).toBe('c1');
  });
});
