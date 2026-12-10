import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { CatalogImage, Icon, PressableScale, useTokens } from '@/ui';
import { radius, type, withAlpha } from '@/theme/tokens';

/** `ProductDetail.video` from the uploads contract §5 (the shared web type does not carry it yet). */
export interface ProductVideoInfo { url: string; posterUrl: string; durationSeconds: number }

export const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function Playing({ url, size }: { url: string; size: number }) {
  const player = useVideoPlayer(url, (instance) => { instance.loop = false; });
  // Started by the shopper's tap (never on load), so there is no autoplay at all.
  useEffect(() => { player.play(); }, [player]);
  return <VideoView testID="product-video" player={player} nativeControls fullscreenOptions={{ enable: true }} allowsPictureInPicture contentFit="contain" style={{ width: size, height: size, backgroundColor: '#000' }} />;
}

/**
 * First gallery slide of a product that has a video: the poster with a play button and the length. Tapping plays it inline
 * with the native controls. `active` is false when the shopper swipes to another slide, which stops and unmounts the player.
 */
export function ProductVideoSlide({ video, size, active, onPlayingChange }: { video: ProductVideoInfo; size: number; active: boolean; onPlayingChange?: (playing: boolean) => void }) {
  const tokens = useTokens();
  const [started, setStarted] = useState(false);
  const playing = started && active;
  useEffect(() => {
    onPlayingChange?.(playing);
    return () => onPlayingChange?.(false);
  }, [playing, onPlayingChange]);
  if (playing) return <Playing url={video.url} size={size} />;
  return <PressableScale scaleTo={1} accessibilityRole="button" accessibilityLabel={`Play product video, ${formatDuration(video.durationSeconds)}`} onPress={() => setStarted(true)} style={{ width: size, height: size }}>
    <CatalogImage uri={video.posterUrl} size={size} rounded={false} />
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 64, height: 64, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(tokens.surfaceRaised, 0.92) }}>
        <Icon name="Play" size={28} color={tokens.foreground} />
      </View>
    </View>
    <View pointerEvents="none" style={{ position: 'absolute', left: 12, bottom: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, backgroundColor: withAlpha(tokens.surfaceRaised, 0.88) }}>
      <Text style={[type.caption, { color: tokens.foreground, fontVariant: ['tabular-nums'] }]}>Video · {formatDuration(video.durationSeconds)}</Text>
    </View>
  </PressableScale>;
}
