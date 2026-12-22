import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { auditService } from '../services/auditService';
import type { AuditEvent, CreateAuditEventInput } from '../types/finance';
import { AuditContext } from './useAudit';

export function AuditProvider({ children }: { children: ReactNode }) {
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(() =>
    auditService.getAuditEvents(),
  );

  const recordAuditEvent = useCallback((input: CreateAuditEventInput) => {
    const created = auditService.createAuditEvent(input);
    setAuditEvents(auditService.getAuditEvents());
    return created;
  }, []);

  const value = useMemo(
    () => ({
      auditEvents,
      recordAuditEvent,
    }),
    [auditEvents, recordAuditEvent],
  );

  return (
    <AuditContext.Provider value={value}>{children}</AuditContext.Provider>
  );
}
