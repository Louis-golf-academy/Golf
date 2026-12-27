// Bản web không có thông báo nền
import type { AlertData } from './liveData';
import { alertsOff, type AlertSettings, type SaveResult } from './alertSettings';

export const alertsSupported = false;
export const getAlertSettings = async (): Promise<AlertSettings> => alertsOff;
export const saveAlertSettings = async (_next: AlertSettings, _data: AlertData): Promise<SaveResult> => 'denied';
export function onLiveData(_data: AlertData) {}
export function useAlertTaps() {}
