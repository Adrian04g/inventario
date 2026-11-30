import { useSession } from '../session';

test('session module loads with its expiration action', () => {
  expect(typeof useSession.getState().expire).toBe('function');
});
