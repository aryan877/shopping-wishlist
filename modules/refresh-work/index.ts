import { requireNativeModule, type EventSubscription } from 'expo';

export type RefreshState = 'none' | 'queued' | 'running' | 'retrying' | 'succeeded' | 'failed';
export type RefreshStatus = { state: RefreshState; error?: string | null; attempts?: number };
export type RefreshEvent = RefreshStatus & { id: number };

type Native = {
  enqueue(id: number, url: string): Promise<{ queued: boolean }>;
  status(id: number): Promise<RefreshStatus>;
  takeResults(): string[];
  addListener(event: 'onRefreshUpdate', cb: (e: RefreshEvent) => void): EventSubscription;
};

export default requireNativeModule<Native>('RefreshWork');
