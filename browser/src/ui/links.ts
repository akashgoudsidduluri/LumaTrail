// Modified by LumaTrail. See public/NOTICE.txt.
const repository = 'https://github.com/akashgoudsidduluri/LumaTrail';
export const websiteUrl = (path: '/' | '/docs') =>
  path === '/docs' ? repository + '/blob/main/README.md' : repository;
