// LumaTrail production worker. Exclude the fixture server and developer automation controls.
import { defineBackground } from 'wxt/utils/define-background';
import './index';
export default defineBackground({ main() {} });
