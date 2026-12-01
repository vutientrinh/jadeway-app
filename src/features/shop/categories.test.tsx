import { fireEvent } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import CategoriesRoute from '../../../app/categories/index';
import { HomeScreen } from './screens';

const mockCategories = [
  { id: 'cat-1', slug: 'fashion', name: 'Fashion' },
  { id: 'cat-2', slug: 'dresses', name: 'Dresses', parentId: 'cat-1' },
];

jest.mock('./api', () => ({
  useHome: () => ({ data: { categories: mockCategories, deals: [], recommended: [] }, isLoading: false, isError: false, refetch: jest.fn() }),
  useWallet: () => ({ data: undefined, isLoading: false, refetch: jest.fn() }),
  useCategories: () => ({ data: mockCategories, isLoading: false, isError: false, isRefetching: false, refetch: jest.fn() }),
  useProducts: () => ({ data: { pages: [{ content: [] }] }, isLoading: false, isError: false, isRefetching: false, refetch: jest.fn() }),
}));
jest.mock('@/lib/campaigns', () => ({ useCampaigns: () => ({ data: [], isLoading: false, refetch: jest.fn() }) }));
jest.mock('@/lib/session', () => ({ useAuth: () => ({ authenticated: false }) }));

const routes = {
  _layout: () => <Stack screenOptions={{ headerShown: false }} />,
  index: HomeScreen,
  'categories/index': CategoriesRoute,
};

describe('categories browser (pushed from Home)', () => {
  it('opens from the Home "See all" link and goes back to Home', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    // The first "See all" on Home belongs to the Categories section.
    await fireEvent.press(screen.getAllByRole('link', { name: /See all/ })[0]);

    expect(screen).toHavePathname('/categories');
    expect(screen.getByRole('tab', { name: 'Fashion' })).toBeTruthy();
    expect(screen.getByText('Dresses')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(screen).toHavePathname('/');
  });

  it('goes to Home from the back button after a direct /categories load', async () => {
    await renderRouter(routes, { initialUrl: '/categories' });
    expect(screen).toHavePathname('/categories');

    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(screen).toHavePathname('/');
    expect(screen.getByRole('search', { name: 'Search products and shops' })).toBeTruthy();
  });
});
