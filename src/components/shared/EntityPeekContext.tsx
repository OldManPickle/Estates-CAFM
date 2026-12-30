import React, { createContext, useContext, useMemo } from 'react';
import type { RelationalDataset, RelationalEntityType } from '../../utils/relationalGraph';
import {
  buildEntityPeekSummary,
  type EntityPeekSummary,
} from '../../utils/connectedHubEngine';

export interface EntityPeekContextValue {
  dataset: RelationalDataset | null;
  canViewCommercial: boolean;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
}

const EntityPeekContext = createContext<EntityPeekContextValue>({
  dataset: null,
  canViewCommercial: true,
});

export interface EntityPeekProviderProps {
  dataset: RelationalDataset;
  canViewCommercial: boolean;
  onNavigateEntity?: (type: RelationalEntityType, id: string, label: string) => void;
  children: React.ReactNode;
}

export const EntityPeekProvider: React.FC<EntityPeekProviderProps> = ({
  dataset,
  canViewCommercial,
  onNavigateEntity,
  children,
}) => {
  const value = useMemo<EntityPeekContextValue>(
    () => ({ dataset, canViewCommercial, onNavigateEntity }),
    [dataset, canViewCommercial, onNavigateEntity]
  );

  return <EntityPeekContext.Provider value={value}>{children}</EntityPeekContext.Provider>;
};

export function useEntityPeekContext(): EntityPeekContextValue {
  return useContext(EntityPeekContext);
}

export function useEntityPeekSummary(
  type: RelationalEntityType,
  id: string,
  enabled: boolean
): EntityPeekSummary | null {
  const { dataset, canViewCommercial } = useContext(EntityPeekContext);
  return useMemo(() => {
    if (!enabled || !dataset || !id) return null;
    return buildEntityPeekSummary(type, id, dataset, canViewCommercial);
  }, [enabled, dataset, canViewCommercial, type, id]);
}
