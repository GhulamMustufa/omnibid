import { auth as clerkAuth } from '@clerk/nextjs/server';
import { headers, cookies } from 'next/headers';

/**
 * Unified authentication resolver.
 * In standard operation (production & development), delegates directly to Clerk auth().
 * When ENABLE_TEST_AUTH === 'true' (in dedicated E2E test runs only), allows simulating
 * authenticated test personas (e.g. User A vs User B) via 'x-test-user-id' header or 'test_user_id' cookie.
 */
export async function getAuthUser(): Promise<{ userId: string | null }> {
  if (process.env.ENABLE_TEST_AUTH === 'true') {
    try {
      const headerList = await headers();
      const testUserHeader = headerList.get('x-test-user-id');
      if (testUserHeader) {
        return { userId: testUserHeader };
      }
    } catch {
      // In contexts where headers() is not available
    }

    try {
      const cookieList = await cookies();
      const testUserCookie = cookieList.get('test_user_id')?.value;
      if (testUserCookie) {
        return { userId: testUserCookie };
      }
    } catch {
      // In contexts where cookies() is not available
    }
  }

  try {
    return await clerkAuth();
  } catch (error) {
    if (process.env.ENABLE_TEST_AUTH === 'true') {
      return { userId: null };
    }
    throw error;
  }
}
