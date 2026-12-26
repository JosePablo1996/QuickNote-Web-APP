// src/contexts/components/Security/DeviceInfo.tsx
import React from 'react';
import { Smartphone, Monitor, Tablet, Laptop, Globe, Wifi, Clock } from 'lucide-react';

interface DeviceInfoProps {
  deviceType?: string;
  deviceBrand?: string | null;
  deviceModel?: string | null;
  deviceName?: string;
  browser?: string;
  os?: string;
  ipAddress?: string;
  location?: string | null;
  lastActivity?: string;
  showBrowser?: boolean;
  showOs?: boolean;
  showIp?: boolean;
  showLocation?: boolean;
  showLastActivity?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const brandColors: Record<string, string> = {
  Apple: '#A2AAAD',
  macOS: '#A2AAAD',
  iOS: '#A2AAAD',
  Samsung: '#1428A0',
  Xiaomi: '#FF6900',
  POCO: '#FACC15',
  Android: '#10B981',
  Windows: '#0EA5E9',
  Microsoft: '#F25022',
  Linux: '#F59E0B',
  Google: '#4285F4',
  Lenovo: '#E2231A',
  Dell: '#007DB8',
  HP: '#0096D6',
  ASUS: '#005AA9',
};

const brandEmojis: Record<string, string> = {
  Apple: '🍎',
  macOS: '🍎',
  iOS: '🍎',
  Samsung: '📱',
  Xiaomi: '📱',
  POCO: '📱',
  Android: '🤖',
  Windows: '🪟',
  Microsoft: '🪟',
  Linux: '🐧',
  Google: '🔍',
  Lenovo: '💻',
  Dell: '💻',
  HP: '💻',
  ASUS: '💻',
};

const getDeviceIcon = (deviceType?: string, sizeClass = 'w-4 h-4') => {
  const type = (deviceType || '').toLowerCase();
  if (type === 'mobile') return <Smartphone className={sizeClass} />;
  if (type === 'tablet') return <Tablet className={sizeClass} />;
  if (type === 'desktop') return <Monitor className={sizeClass} />;
  return <Laptop className={sizeClass} />;
};

const DeviceInfo: React.FC<DeviceInfoProps> = ({
  deviceType,
  deviceBrand,
  deviceModel,
  deviceName,
  browser,
  os,
  ipAddress,
  location,
  lastActivity,
  showBrowser = true,
  showOs = true,
  showIp = false,
  showLocation = false,
  showLastActivity = false,
  size = 'md',
  className = '',
}) => {
  const resolvedBrand =
    (deviceBrand && brandColors[deviceBrand] ? deviceBrand : undefined) ||
    (os && os.toLowerCase().includes('windows') ? 'Windows' : undefined) ||
    (os && os.toLowerCase().includes('android') ? 'Android' : undefined) ||
    (os && (os.toLowerCase().includes('mac') || os.toLowerCase().includes('ios')) ? 'Apple' : undefined) ||
    (os && os.toLowerCase().includes('linux') ? 'Linux' : undefined);

  const brandColor = resolvedBrand ? brandColors[resolvedBrand] : '#3B82F6';
  const brandEmoji = resolvedBrand ? brandEmojis[resolvedBrand] || '💻' : '💻';

  const textSizes = {
    sm: { title: 'text-xs', detail: 'text-[11px]', icon: 'w-3.5 h-3.5', padding: 'p-1.5' },
    md: { title: 'text-sm', detail: 'text-xs', icon: 'w-4 h-4', padding: 'p-2.5' },
    lg: { title: 'text-base', detail: 'text-sm', icon: 'w-5 h-5', padding: 'p-3' },
  };
  const currentSize = textSizes[size];

  const getDisplayName = (): string => {
    if (deviceModel && deviceModel !== 'Dispositivo Desconocido') {
      if (deviceBrand && deviceBrand !== 'Desconocido' && !deviceModel.toLowerCase().includes(deviceBrand.toLowerCase())) {
        return `${deviceBrand} ${deviceModel}`;
      }
      return deviceModel;
    }
    return deviceName || 'Dispositivo desconocido';
  };

  const formatDate = (dateString?: string): string => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return date.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <div
        className={`rounded-xl ${currentSize.padding} flex items-center justify-center flex-shrink-0`}
        style={{ backgroundColor: `${brandColor}1A`, color: brandColor }}
      >
        {getDeviceIcon(deviceType, currentSize.icon)}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm">{brandEmoji}</span>
          <p className={`font-semibold text-gray-900 dark:text-white truncate ${currentSize.title}`}>
            {getDisplayName()}
          </p>
        </div>

        {(showBrowser || showOs) && (browser || os) && (
          <p className={`${currentSize.detail} text-gray-500 dark:text-gray-400 mt-0.5`}>
            {showBrowser && browser && browser !== 'Unknown' && browser}
            {showBrowser && showOs && browser && os && ' • '}
            {showOs && os && os !== 'Unknown' && os}
          </p>
        )}

        {(showIp || showLocation) && (ipAddress || location) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
            {showIp && ipAddress && (
              <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
                <Wifi className="w-3 h-3" />
                <span className={currentSize.detail}>{ipAddress}</span>
              </div>
            )}
            {showLocation && location && location !== 'Ubicación desconocida' && (
              <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400">
                <Globe className="w-3 h-3" />
                <span className={currentSize.detail}>{location}</span>
              </div>
            )}
          </div>
        )}

        {showLastActivity && lastActivity && (
          <div className="flex items-center gap-1 mt-1 text-gray-500 dark:text-gray-400">
            <Clock className="w-3 h-3" />
            <span className={currentSize.detail}>Última actividad: {formatDate(lastActivity)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default DeviceInfo;