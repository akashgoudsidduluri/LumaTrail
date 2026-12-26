#!/usr/bin/env bash
# Run in a clean development environment with Chrome for Testing installed.
set -eu
cd "$(dirname "$0")/../browser"
corepack pnpm autorun scenarios,welcome,panel-consent,panel-chat,panel-run,panel-plan,panel-recovery,panel-history,panel-cards,panel-tabs,restart-restore,panel-shortcuts,panel-screenshot-tab,voice,permission-warnings \
  --args '{"ids":["D-lumatrail-a","D-lumatrail-b","D-lumatrail-kit","D-lumatrail-reader","D-lumatrail-mixed-tables","D-lumatrail-evidence","B3-same-process-frame","B4-skipped-frames","C-2.4-obscured-banner","R5-nested-control","R5-hover-row-swap","C-2.8-delete-approved","C-2.8-delete-declined","C-2.8-pay-rerendered","U-8.3-bytes","U-8.3-multiple","U-8.3-write","U-8.3-chooser"]}' --timeout 240
corepack pnpm autorun panel-attach,panel-compact,panel-instructions,panel-save,providers-test,providers-window --no-build --timeout 180
corepack pnpm autorun alerts --no-build --timeout 90
corepack pnpm autorun alerts --product-permissions --timeout 90
