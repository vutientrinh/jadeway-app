import { fireEvent, render } from '@testing-library/react-native';
import * as ExpoVideo from 'expo-video';
import { formatDuration, ProductVideoSlide } from './ProductVideo';

const video = { url: 'http://x/video.mp4', posterUrl: 'http://x/poster.jpg', durationSeconds: 45 };
const player = (ExpoVideo as unknown as { __player: { play: jest.Mock } }).__player;

beforeEach(() => player.play.mockClear());

describe('ProductVideoSlide', () => {
  it('shows the poster with a play button and never autoplays', async () => {
    const view = await render(<ProductVideoSlide video={video} size={320} active />);
    expect(view.getByLabelText('Play product video, 0:45')).toBeTruthy();
    expect(view.getByText('Video · 0:45')).toBeTruthy();
    expect(view.queryByTestId('product-video')).toBeNull();
    expect(player.play).not.toHaveBeenCalled();
  });

  it('plays inline after a tap, and drops the player when the shopper swipes away', async () => {
    const view = await render(<ProductVideoSlide video={video} size={320} active />);
    await fireEvent.press(view.getByLabelText('Play product video, 0:45'));
    expect(view.getByTestId('product-video')).toBeTruthy();
    expect(player.play).toHaveBeenCalledTimes(1);
    await view.rerender(<ProductVideoSlide video={video} size={320} active={false} />);
    expect(view.queryByTestId('product-video')).toBeNull();
    expect(view.getByLabelText('Play product video, 0:45')).toBeTruthy();
  });

  it('formats the length as m:ss', () => {
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(60)).toBe('1:00');
  });
});
