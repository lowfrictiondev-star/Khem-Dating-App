import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  ImageProps,
  ImageStyle,
  NativeSyntheticEvent,
  StyleProp,
} from 'react-native';
import { remoteLogger } from '@/services/RemoteLoggingService';

type PhotoLoadState = 'loading' | 'loaded' | 'error';

interface ProfilePhotoImageProps {
  photoId: number | string;
  photoUrl: string;
  style: StyleProp<ImageStyle>;
  resizeMode?: ImageProps['resizeMode'];
  loadingOverlay?: React.ReactNode;
  errorOverlay?: React.ReactNode;
}

const MAX_RETRIES = 1;

export function ProfilePhotoImage({
  photoId,
  photoUrl,
  style,
  resizeMode = 'cover',
  loadingOverlay,
  errorOverlay,
}: ProfilePhotoImageProps) {
  const [retryCount, setRetryCount] = useState(0);
  const [loadState, setLoadState] = useState<PhotoLoadState>('loading');
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setRetryCount(0);
    setLoadState('loading');

    return () => {
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
      }
    };
  }, [photoId, photoUrl]);

  const separator = photoUrl.includes('?') ? '&' : '?';
  const displayUrl = `${photoUrl}${separator}photo=${encodeURIComponent(String(photoId))}&retry=${retryCount}`;

  const handleError = (event: NativeSyntheticEvent<{ error: string }>) => {
    const safeMessage = event.nativeEvent.error
      .replace(/https?:\/\/\S+/gi, '[redacted URL]')
      .slice(0, 200);

    remoteLogger.warn('ProfilePhotoImage: Image request failed', {
      photoId,
      retryCount,
      error: safeMessage,
    });

    if (retryCount < MAX_RETRIES) {
      setLoadState('loading');
      if (retryTimer.current) {
        clearTimeout(retryTimer.current);
      }
      retryTimer.current = setTimeout(() => {
        setRetryCount(count => count + 1);
      }, 1200);
      return;
    }

    setLoadState('error');
  };

  return (
    <>
      <Image
        key={retryCount}
        source={{ uri: displayUrl }}
        style={style}
        resizeMode={resizeMode}
        onLoad={() => {
          setLoadState('loaded');
          remoteLogger.info('ProfilePhotoImage: Image loaded', {
            photoId,
            retryCount,
          });
        }}
        onError={handleError}
      />
      {loadState === 'loading' && loadingOverlay}
      {loadState === 'error' && errorOverlay}
    </>
  );
}
