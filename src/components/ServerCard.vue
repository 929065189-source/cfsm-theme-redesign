<template>
  <article
    class="v3-server-card"
    :class="{
      'is-compact': compact,
      'is-spotlight': isSpotlight && !compact,
      'is-offline': !online,
    }"
    :data-archetype="dna.archetype"
    :data-server-id="server.id"
    :style="cardVars"
    role="button"
    tabindex="0"
    @click="goDetail"
    @keydown.enter.prevent="goDetail"
    @keydown.space.prevent="goDetail"
  >
    <!-- Claude Editorial Morandi Top Hairline -->
    <div class="v3-card-top-bar" aria-hidden="true"></div>

    <!-- Layer 1: Identity & Status Header -->
    <header class="v3-card-head">
      <div class="v3-card-id">
        <span class="v3-card-serial num">No.{{ serialLabel }}</span>
        <RegionFlag :code="server.region || server.country_code" :source-base="sourceBase" />
        <OsIcon :os="server.os" :source-base="sourceBase" />
        <div class="v3-card-title-wrap">
          <h3 class="v3-card-title" :title="server.name">{{ server.name }}</h3>
          <div v-if="!compact" class="v3-card-specs">
            {{ specSummary }} · {{ archetypeShort }}
          </div>
        </div>
      </div>

      <div class="v3-card-badges">
        <span v-if="hasHighLoss && online" class="v3-badge v3-badge-alert status-danger">
          {{ t('highLossBadge') }}
        </span>
        <span v-else-if="!online" class="v3-badge v3-badge-offline status-muted">
          {{ t('offline') }}
        </span>
        <span v-else-if="isSpotlight && !compact && designLang !== 'claude-editorial'" class="v3-badge v3-badge-accent">
          {{ t('spotlightTag') }}
        </span>

        <span v-if="ipStackLabel" class="v3-badge v3-badge-muted num">{{ ipStackLabel }}</span>
      </div>
    </header>

    <!-- Dedicated Lifecycle & Billing Row: ① Uptime · ② Expire Date · ③ Renewal Price · ④ Monthly Reset Calendar -->
    <section v-if="!compact" class="v3-lifecycle-row" :data-count="lifecycleCount" aria-label="Lifecycle and Billing">
      <!-- ① Uptime Module -->
      <div class="v3-uptime-module" :class="uptimeStatusClass" data-module="uptime">
        <span class="v3-uptime-icon" aria-hidden="true">
          <svg viewBox="0 0 18 18" class="v3-uptime-svg">
            <circle cx="9" cy="9" r="7.2" fill="none" stroke="currentColor" stroke-width="1.35" opacity="0.32" />
            <path d="M9 4.8V9.2L12.1 11" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span class="v3-uptime-pulse"></span>
        </span>
        <div class="v3-uptime-text">
          <span class="v3-lifecycle-k">{{ t('uptimeLabel') }}</span>
          <span class="v3-uptime-val num" :title="uptimeTooltip">
            <KineticNumber
              v-if="online && uptimeHours !== null"
              :value="uptimeHours"
              :decimals="1"
              :unit="uptimeUnit"
              size="inline"
            />
            <template v-else>{{ online ? '--' : t('offline') }}</template>
          </span>
        </div>
      </div>

      <!-- ② Expire Date Module (Right next to Uptime, gated by sysConfig.show_expire) -->
      <div
        v-if="showExpireModule"
        class="v3-lifecycle-mod v3-expire-module"
        :class="expireInfo.statusClass"
        data-module="expire"
        :data-expire-state="expireInfo.state"
      >
        <span class="v3-lifecycle-ico" aria-hidden="true">
          <svg viewBox="0 0 16 16" class="v3-mod-svg">
            <rect x="2" y="3" width="12" height="11" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.3" />
            <line x1="2" y1="6.4" x2="14" y2="6.4" stroke="currentColor" stroke-width="1.15" />
            <line x1="5.2" y1="1.6" x2="5.2" y2="4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
            <line x1="10.8" y1="1.6" x2="10.8" y2="4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
          </svg>
        </span>
        <div class="v3-lifecycle-meta">
          <span class="v3-lifecycle-k">{{ t('expireLabel') }}</span>
          <div class="v3-lifecycle-val-row num">
            <span class="v3-expire-date">{{ expireInfo.dateText }}</span>
            <span v-if="expireInfo.badgeText" class="v3-days-pill" :class="expireInfo.statusClass">
              {{ expireInfo.badgeText }}
            </span>
          </div>
        </div>
      </div>

      <!-- ③ Renewal Price Module (Right next to Expire Date, gated by sysConfig.show_price) -->
      <div
        v-if="showPriceModule"
        class="v3-lifecycle-mod v3-price-module"
        :class="priceInfo.statusClass"
        data-module="price"
        :data-price-kind="priceInfo.kind"
      >
        <span class="v3-lifecycle-ico" aria-hidden="true">
          <svg viewBox="0 0 16 16" class="v3-mod-svg">
            <path d="M2.2 8.2V3.6C2.2 2.83 2.83 2.2 3.6 2.2H8.2L13.8 7.8L8.2 13.4L2.2 8.2Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
            <circle cx="5.4" cy="5.4" r="1" fill="currentColor" />
          </svg>
        </span>
        <div class="v3-lifecycle-meta">
          <span class="v3-lifecycle-k">{{ t('priceLabel') }}</span>
          <div class="v3-lifecycle-val-row num">
            <span class="v3-price-val" :class="priceInfo.valClass">{{ priceInfo.text }}</span>
            <span v-if="priceInfo.autoRenewal" class="v3-autorenew-pill">{{ t('autoRenew') }}</span>
          </div>
        </div>
      </div>

      <!-- ④ Monthly Reset Day Calendar Tear-Off Badge -->
      <div v-if="resetDay" class="v3-reset-calendar" data-module="reset-day">
        <svg viewBox="0 0 30 32" class="v3-cal-svg" aria-hidden="true">
          <rect x="1.5" y="4" width="27" height="26.5" rx="5.5" fill="var(--surface-card)" stroke="var(--border-strong)" stroke-width="1.2" />
          <path d="M1.5 9.5C1.5 6.46 3.96 4 7 4H23C26.04 4 28.5 6.46 28.5 9.5V11.5H1.5V9.5Z" fill="var(--accent)" />
          <rect x="8" y="1.5" width="2.4" height="5" rx="1.2" fill="var(--text-secondary)" />
          <rect x="19.6" y="1.5" width="2.4" height="5" rx="1.2" fill="var(--text-secondary)" />
          <text x="15" y="24.5" text-anchor="middle" font-size="13" font-weight="700" fill="var(--text-primary)" class="mono">{{ resetDay }}</text>
        </svg>
        <div class="v3-reset-meta">
          <span class="v3-reset-title">{{ t('resetMonthlyFmt', { d: resetDay }) }}</span>
          <span class="v3-reset-sub num">{{ resetDaysText }}</span>
        </div>
      </div>
    </section>

    <!-- Layer 2: M11 2x2 Wide Precision Hardware Telemetry Cards + 4-Tier Semantic Colors -->
    <section v-if="!compact" class="v3-quad-gauges" :data-dna-craft="dna.archetype" aria-label="Core Resource Gauges">
      <!-- 1. CPU: Wide 16-Bar Precision Spectrum Pulse Meter -->
      <div class="v3-gauge-cell v3-quad-cell" :class="cpuStatusClass" data-gauge="cpu" data-viz-type="spectrum-meter">
        <div class="v3-hw-head">
          <div class="v3-hw-title-group">
            <span class="v3-hw-dot"></span>
            <span class="v3-hw-title">{{ t('cpu') }}</span>
          </div>
          <div class="v3-hw-val num" :class="cpuStatusClass">
            <KineticNumber :value="cpuPct" :decimals="1" unit="%" size="inline" />
          </div>
        </div>
        <div class="v3-hw-viz">
          <svg viewBox="0 0 200 38" class="v3-hw-svg" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" y1="30" x2="200" y2="30" stroke="var(--border-hairline)" stroke-width="1" />
            <line x1="1" y1="28" x2="1" y2="33" stroke="var(--text-muted)" stroke-width="1" opacity="0.5" />
            <line x1="100" y1="28" x2="100" y2="33" stroke="var(--text-muted)" stroke-width="1" opacity="0.5" />
            <line x1="199" y1="28" x2="199" y2="33" stroke="var(--text-muted)" stroke-width="1" opacity="0.5" />
            <g class="v3-cpu-bars">
              <rect
                v-for="bar in cpuSpectrumBars"
                :key="bar.idx"
                :x="bar.x"
                :y="27 - bar.h"
                width="9"
                :height="bar.h"
                rx="2.5"
                :fill="bar.lit ? cpuStrokeVar : 'var(--border-subtle)'"
                :fill-opacity="bar.opacity"
                class="v3-spectrum-bar"
                :data-lit="bar.lit ? 'true' : 'false'"
              />
            </g>
          </svg>
        </div>
        <div class="v3-hw-foot num">
          <span class="v3-hw-foot-l">{{ cpuCores }} vCPU</span>
          <span class="v3-hw-foot-r" :class="cpuStatusClass">{{ cpuStateWord }}</span>
        </div>
      </div>

      <!-- 2. RAM: Wide Horizontal Layered Liquid Tank SVG (+ Optional Swap Layer) -->
      <div class="v3-gauge-cell v3-quad-cell" :class="memStatusClass" data-gauge="ram" data-viz-type="liquid-tank">
        <div class="v3-hw-head">
          <div class="v3-hw-title-group">
            <span class="v3-hw-dot"></span>
            <span class="v3-hw-title">{{ t('memory') }}</span>
            <span v-if="swapPct > 0" class="v3-hw-swap-badge num">Swap {{ fmtMB(server.swap_used) }}</span>
          </div>
          <div class="v3-hw-val num" :class="memStatusClass">
            <KineticNumber :value="memPct" :decimals="0" unit="%" size="inline" />
          </div>
        </div>
        <div class="v3-hw-viz">
          <svg viewBox="0 0 200 38" class="v3-hw-svg" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <clipPath :id="ramClipId">
                <rect x="1.5" y="4.5" width="197" height="21" rx="6" />
              </clipPath>
              <linearGradient :id="ramGradId" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" :stop-color="memStrokeVar" stop-opacity="0.22" />
                <stop offset="100%" :stop-color="memStrokeVar" stop-opacity="0.52" />
              </linearGradient>
            </defs>
            <rect
              x="1"
              y="4"
              width="198"
              height="22"
              rx="6.5"
              fill="var(--surface-card)"
              stroke="var(--border-subtle)"
              stroke-width="1.2"
            />
            <g :clip-path="`url(#${ramClipId})`">
              <rect
                v-if="memArcPct > 0.3"
                x="1.5"
                y="4.5"
                :width="ramFillW"
                height="21"
                :fill="`url(#${ramGradId})`"
                class="v3-tank-liquid"
              />
              <line
                v-if="memArcPct > 0.3"
                :x1="1.5 + ramFillW"
                y1="5.5"
                :x2="1.5 + ramFillW"
                y2="24.5"
                :stroke="memStrokeVar"
                stroke-width="2.2"
                stroke-linecap="round"
                opacity="0.95"
              />
            </g>
            <!-- 25% / 50% / 75% Vertical Scale Ticks -->
            <line x1="50" y1="6" x2="50" y2="24" stroke="var(--text-muted)" stroke-width="0.9" stroke-dasharray="2 2" opacity="0.32" />
            <line x1="100" y1="5" x2="100" y2="25" stroke="var(--text-muted)" stroke-width="1" stroke-dasharray="2 2" opacity="0.42" />
            <line x1="150" y1="6" x2="150" y2="24" stroke="var(--text-muted)" stroke-width="0.9" stroke-dasharray="2 2" opacity="0.32" />
            <!-- Optional Trailing Amber Swap Bar -->
            <g v-if="swapPct > 0">
              <rect x="1" y="30" width="198" height="4.5" rx="2.25" fill="var(--border-subtle)" opacity="0.55" />
              <rect x="1" y="30" :width="swapBarW" height="4.5" rx="2.25" fill="var(--status-warn)" opacity="0.88" />
            </g>
          </svg>
        </div>
        <div class="v3-hw-foot num">
          <span class="v3-hw-foot-l">{{ t('hwUsedPrefix') }} {{ fmtMB(server.ram_used) }}</span>
          <span class="v3-hw-foot-r">{{ t('hwTotalPrefix') }} {{ fmtMB(server.ram_total) }}</span>
        </div>
      </div>

      <!-- 3. Disk: Single-Row 20-Cell Precision SSD Sector Matrix -->
      <div class="v3-gauge-cell v3-quad-cell" :class="diskStatusClass" data-gauge="disk" data-viz-type="ssd-matrix">
        <div class="v3-hw-head">
          <div class="v3-hw-title-group">
            <span class="v3-hw-dot"></span>
            <span class="v3-hw-title">{{ t('disk') }}</span>
          </div>
          <div class="v3-hw-val num" :class="diskStatusClass">
            <KineticNumber :value="diskPct" :decimals="0" unit="%" size="inline" />
          </div>
        </div>
        <div class="v3-hw-viz">
          <svg viewBox="0 0 200 38" class="v3-hw-svg" preserveAspectRatio="none" aria-hidden="true">
            <g class="v3-ssd-sectors">
              <rect
                v-for="sec in diskSectors"
                :key="sec.idx"
                :x="sec.x"
                y="6"
                width="7.6"
                height="21"
                rx="2.2"
                :fill="sec.lit ? diskStrokeVar : 'var(--border-subtle)'"
                :fill-opacity="sec.lit ? 0.92 : 0.45"
                class="v3-platter-seg"
                :data-lit="sec.lit ? 'true' : 'false'"
              />
            </g>
            <line x1="1" y1="31" x2="199" y2="31" stroke="var(--border-hairline)" stroke-width="1" />
            <line x1="100" y1="29" x2="100" y2="33" stroke="var(--text-muted)" stroke-width="1" opacity="0.45" />
          </svg>
        </div>
        <div class="v3-hw-foot num">
          <span class="v3-hw-foot-l">{{ t('hwUsedPrefix') }} {{ fmtMB(server.disk_used) }}</span>
          <span class="v3-hw-foot-r">{{ t('hwTotalPrefix') }} {{ fmtMB(server.disk_total) }}</span>
        </div>
      </div>

      <!-- 4. Load: Left 180° 4-Zone Pointer Pressure Dial + Right 3 Horizontal Pressure Bars -->
      <div class="v3-gauge-cell v3-quad-cell v3-load-cell" :class="loadStatusClass" data-gauge="load" data-viz-type="load-dial-bars">
        <div class="v3-hw-head">
          <div class="v3-hw-title-group">
            <span class="v3-hw-dot"></span>
            <span class="v3-hw-title">{{ t('colLoad') }}</span>
          </div>
          <div class="v3-hw-val num" :class="loadStatusClass">
            <KineticNumber :value="loadNum" :decimals="2" unit="" size="inline" />
          </div>
        </div>
        <div class="v3-hw-viz v3-load-wide-viz">
          <svg viewBox="0 0 76 44" class="v3-load-dial-svg" aria-hidden="true">
            <path :d="arcPath(38, 38, 28, 180, 238)" fill="none" stroke="var(--status-good)" stroke-width="5" stroke-linecap="round" opacity="0.34" />
            <path :d="arcPath(38, 38, 28, 243, 296)" fill="none" stroke="var(--status-normal)" stroke-width="5" stroke-linecap="round" opacity="0.34" />
            <path :d="arcPath(38, 38, 28, 301, 336)" fill="none" stroke="var(--status-warn)" stroke-width="5" stroke-linecap="round" opacity="0.38" />
            <path :d="arcPath(38, 38, 28, 341, 360)" fill="none" stroke="var(--status-danger)" stroke-width="5" stroke-linecap="round" opacity="0.46" />
            <path
              v-if="loadDialSweep > 1"
              :d="arcPath(38, 38, 28, 180, 180 + loadDialSweep)"
              fill="none"
              :stroke="loadStrokeVar"
              stroke-width="5.2"
              stroke-linecap="round"
            />
            <g :transform="`rotate(${loadNeedleAngle} 38 38)`" class="v3-dial-needle">
              <line x1="38" y1="38" x2="38" y2="14" :stroke="loadStrokeVar" stroke-width="2.1" stroke-linecap="round" />
            </g>
            <circle cx="38" cy="38" r="3.8" fill="var(--surface-card)" :stroke="loadStrokeVar" stroke-width="1.9" />
          </svg>
          <div class="v3-load-hbars" data-load-bars="3">
            <div v-for="bar in loadTrendBars" :key="bar.id" class="v3-load-hbar-row num">
              <span class="v3-load-hbar-k">{{ bar.id }}</span>
              <span class="v3-load-hbar-track">
                <span
                  class="v3-load-hbar-fill"
                  :style="{ width: bar.pct + '%', background: bar.colorVar, opacity: bar.opacity }"
                ></span>
              </span>
              <span class="v3-load-hbar-v">{{ bar.valText }}</span>
            </div>
          </div>
        </div>
        <div class="v3-hw-foot num">
          <span class="v3-hw-foot-l">{{ t('loadBaseFmt', { c: cpuCores }) }}</span>
          <span class="v3-hw-foot-r" :class="loadStatusClass">{{ loadRatioPct }}%</span>
        </div>
      </div>
    </section>

    <!-- Compact Mode: Lifecycle Strip + 2x2 L2 Mini Precision Cells -->
    <template v-else>
      <section class="v3-compact-lifecycle num" aria-label="Compact Lifecycle">
        <span class="v3-compact-life-item" :class="uptimeStatusClass" :title="uptimeTooltip" data-module="uptime">
          <span class="v3-compact-dot" aria-hidden="true"></span>
          <KineticNumber
            v-if="online && uptimeHours !== null"
            :value="uptimeHours"
            :decimals="1"
            :unit="uptimeUnit"
            size="inline"
          />
          <template v-else>{{ online ? '--' : t('offline') }}</template>
        </span>
        <span v-if="showExpireModule" class="v3-compact-life-item" :class="expireInfo.statusClass" data-module="expire">
          <span>{{ expireInfo.dateText }}</span>
          <span v-if="expireInfo.badgeText" class="v3-days-pill" :class="expireInfo.statusClass">{{ expireInfo.badgeText }}</span>
        </span>
        <span v-if="showPriceModule" class="v3-compact-life-item" :class="priceInfo.statusClass" data-module="price">
          <span>{{ priceInfo.text }}</span>
        </span>
      </section>

      <section class="v3-compact-hw-grid num" aria-label="Compact Hardware Telemetry">
        <div v-for="m in compactHwCells" :key="m.k" class="v3-compact-cell" :data-metric="m.k">
          <div class="v3-compact-cell-top">
            <span class="v3-metric-k">{{ m.label }}</span>
            <strong class="v3-compact-val" :class="m.cls">
              <KineticNumber :value="m.val" :decimals="m.dec" :unit="m.unit" size="inline" />
            </strong>
          </div>
          <div class="v3-compact-cell-sub">{{ m.sub }}</div>
          <div class="v3-micro-bar" aria-hidden="true">
            <span class="v3-micro-bar-fill" :style="{ width: m.bar + '%', background: m.color }"></span>
          </div>
        </div>
      </section>
    </template>

    <!-- Layer 3: Enlarged Live Download/Upload Speeds & 5-Tier Monthly Traffic Quota -->
    <section class="v3-card-network">
      <!-- Enlarged Side-by-Side Download / Upload Speed Cards -->
      <div class="v3-speed-duo" :class="{ 'is-compact-speed': compact }">
        <div class="v3-speed-card is-down" data-speed-dir="down">
          <div class="v3-speed-head">
            <span class="v3-speed-dir-badge is-down" aria-hidden="true">↓</span>
            <span class="v3-speed-label">{{ t('speedDownload') }}</span>
          </div>
          <div class="v3-speed-val num" :class="downSpeedClass">
            <KineticNumber :formatted="fmtSpeed(server.net_in_speed)" size="inline" />
          </div>
          <div v-if="!compact" class="v3-speed-meter" aria-hidden="true">
            <span class="v3-speed-meter-fill is-down" :style="{ width: `${downIntensityPct}%` }"></span>
          </div>
        </div>

        <div class="v3-speed-card is-up" data-speed-dir="up">
          <div class="v3-speed-head">
            <span class="v3-speed-dir-badge is-up" aria-hidden="true">↑</span>
            <span class="v3-speed-label">{{ t('speedUpload') }}</span>
          </div>
          <div class="v3-speed-val num" :class="upSpeedClass">
            <KineticNumber :formatted="fmtSpeed(server.net_out_speed)" size="inline" />
          </div>
          <div v-if="!compact" class="v3-speed-meter" aria-hidden="true">
            <span class="v3-speed-meter-fill is-up" :style="{ width: `${upIntensityPct}%` }"></span>
          </div>
        </div>
      </div>

      <!-- 5-Tier Monthly Traffic Quota Panel -->
      <div
        v-if="!compact && showTrafficQuota"
        class="v3-quota-panel"
        :class="quotaTier.tier"
        :data-quota-tier="quotaTier.tier"
      >
        <div class="v3-quota-top">
          <div class="v3-quota-total-block">
            <span class="v3-quota-k">{{ t('quotaTotalLabel') }}</span>
            <div class="v3-quota-total-row">
              <strong class="v3-quota-total-val num">{{ trafficLimitText }}</strong>
              <span class="v3-quota-mode-pill">{{ quotaModeLabel }}</span>
            </div>
          </div>

          <div class="v3-quota-status-block">
            <span class="v3-quota-tier-badge" :class="quotaTier.tier">
              <svg v-if="quotaTier.level === 2" viewBox="0 0 14 14" class="v3-quota-ico" aria-hidden="true">
                <path d="M7 1.8L12.6 11.8H1.4L7 1.8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
                <line x1="7" y1="5.2" x2="7" y2="8.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
                <circle cx="7" cy="10.2" r="0.75" fill="currentColor" />
              </svg>
              <span v-else-if="quotaTier.level === 3" class="v3-quota-pulse-dot" aria-hidden="true"></span>
              {{ t(quotaTier.badgeKey) }}
            </span>
            <strong class="v3-quota-pct num" :class="quotaTier.statusClass">
              {{ trafficRatio.toFixed(1) }}%
            </strong>
          </div>
        </div>

        <div class="v3-quota-breakdown num">
          <span>
            {{ t('quotaUsedLabel') }}
            <strong :class="quotaTier.statusClass">{{ fmtBytes(monthlyUsed) }}</strong>
          </span>
          <span v-if="quotaOverageBytes > 0" class="status-danger">
            {{ t('quotaOverLabel') }}
            <strong>+{{ fmtBytes(quotaOverageBytes) }}</strong>
          </span>
          <span v-else>
            {{ t('quotaRemainLabel') }}
            <strong>{{ fmtBytes(quotaRemainBytes) }}</strong>
          </span>
        </div>

        <!-- Thick 12px SVG Progress Bar with 50% / 80% / 90% / 100% Anchor Ticks -->
        <svg viewBox="0 0 240 12" class="v3-quota-svg v3-quota-bar-svg" preserveAspectRatio="none" aria-hidden="true">
          <rect x="0" y="1" width="240" height="10" rx="5" fill="var(--border-subtle)" />
          <rect
            x="0"
            y="1"
            :width="Math.max(trafficRatio > 0 ? 4 : 0, (clampPct(trafficRatio) / 100) * 240)"
            height="10"
            rx="5"
            :fill="quotaTier.barColorVar"
            :class="{ 'v3-quota-bar-pulse': quotaTier.level >= 4 }"
          />
          <line x1="120" y1="0" x2="120" y2="12" stroke="var(--surface-card)" stroke-width="1.5" opacity="0.9" />
          <line x1="192" y1="0" x2="192" y2="12" stroke="var(--surface-card)" stroke-width="1.5" opacity="0.9" />
          <line x1="216" y1="0" x2="216" y2="12" stroke="var(--surface-card)" stroke-width="1.5" opacity="0.9" />
          <line x1="238.5" y1="0" x2="238.5" y2="12" stroke="var(--surface-card)" stroke-width="1.5" opacity="0.9" />
        </svg>

        <!-- Percentage Milestone Ruler -->
        <div class="v3-quota-ruler num" aria-hidden="true">
          <span class="v3-quota-tick is-t0 is-reached" data-tick="0">0%</span>
          <span class="v3-quota-tick is-t50" :class="{ 'is-reached': trafficRatio >= 50 }" data-tick="50">50%</span>
          <span class="v3-quota-tick is-t80" :class="{ 'is-reached': trafficRatio >= 80 }" data-tick="80">80%</span>
          <span class="v3-quota-tick is-t90" :class="{ 'is-reached': trafficRatio >= 90 }" data-tick="90">90%</span>
          <span class="v3-quota-tick is-t100" :class="{ 'is-reached': trafficRatio >= 100 }" data-tick="100">100%</span>
        </div>
      </div>

      <!-- Unlimited Node: Emphasized Monthly Cumulative Traffic -->
      <div v-else-if="!compact" class="v3-quota-panel is-unlimited" data-quota-tier="unlimited">
        <div class="v3-quota-unlimited-row">
          <span class="v3-quota-k">{{ t('quotaUnlimitedTitle') }}</span>
          <strong class="v3-quota-total-val num">{{ fmtBytes(unlimitedTotalBytes) }}</strong>
        </div>
        <div class="v3-quota-breakdown num">
          <span class="status-normal">↑ {{ fmtBytes(unlimitedTxBytes) }}</span>
          <span class="status-good">↓ {{ fmtBytes(unlimitedRxBytes) }}</span>
        </div>
      </div>

      <!-- Compact Mode: 5-Tier Monthly Traffic Quota Bar -->
      <div
        v-else-if="compact && showTrafficQuota"
        class="v3-compact-quota"
        :class="quotaTier.tier"
        :data-quota-tier="quotaTier.tier"
      >
        <div class="v3-compact-quota-top num">
          <span class="v3-compact-quota-left">
            <strong>{{ trafficLimitText }}</strong>
            <span class="v3-quota-tier-badge" :class="quotaTier.tier">{{ t(quotaTier.badgeKey) }}</span>
          </span>
          <strong class="v3-compact-quota-pct" :class="quotaTier.statusClass">{{ trafficRatio.toFixed(1) }}%</strong>
        </div>
        <div class="v3-compact-quota-track" aria-hidden="true">
          <span
            class="v3-compact-quota-fill"
            :style="{ width: `${clampPct(trafficRatio)}%`, background: quotaTier.barColorVar }"
          ></span>
        </div>
      </div>

      <div v-else-if="compact" class="v3-compact-quota is-unlimited num" data-quota-tier="unlimited">
        <div class="v3-compact-quota-top">
          <span class="v3-quota-k">{{ t('quotaUnlimitedTitle') }}</span>
          <strong>{{ fmtBytes(unlimitedTotalBytes) }}</strong>
        </div>
      </div>
    </section>

    <!-- Layer 4: Side-by-Side 3-Net Latency & Loss History Strip (Recent X Cycles + Live Value) -->
    <section
      v-if="showThreeNetSection"
      class="v3-card-threenet"
      :style="{ '--line-count': activeLines.length }"
    >
      <div class="v3-threenet-split" data-threenet-layout="side-by-side">
        <!-- Left Column: 3-Net Latency History Bars + Live ms -->
        <div class="v3-net-col v3-net-col-latency" data-net-section="latency">
          <div class="v3-net-col-head">
            <svg viewBox="0 0 16 16" class="v3-net-col-ico" aria-hidden="true">
              <path d="M1.5 9H4.2L5.8 4.2L8.6 12.2L10.6 7.5L12 9H14.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span class="v3-net-col-title">{{ t('netLatencyRow') }}</span>
            <span class="v3-net-cycle-badge num" data-cycle-badge="latency">{{ t('threeNetCyclesBadge', { n: historyCycles }) }}</span>
          </div>
          <div class="v3-split-list">
            <div
              v-for="line in activeLines"
              :key="`lat-${line.key}`"
              class="v3-split-row v3-lat-row"
              :class="{ 'is-timeout': line.isTimeout }"
              :data-carrier="line.key"
            >
              <span class="v3-line-name">{{ line.name }}</span>
              <svg
                viewBox="0 0 84 16"
                class="v3-lat-history-svg"
                data-viz="latency-history"
                :data-cycles="historyCycles"
                role="img"
                :aria-label="`${line.name} ${t('netLatencyRow')} ${line.pingText}`"
              >
                <line x1="0" y1="15.2" x2="84" y2="15.2" stroke="var(--border-hairline)" stroke-width="0.6" />
                <rect
                  v-for="bar in line.latencyBars"
                  :key="bar.idx"
                  :x="bar.x"
                  :y="bar.y"
                  :width="bar.w"
                  :height="bar.h"
                  rx="1.2"
                  :class="[`v3-hbar-${bar.state}`, { 'is-latest': bar.isLatest }]"
                  :data-tier="bar.state"
                ><title>{{ bar.tip }}</title></rect>
              </svg>
              <span class="v3-line-ms num" :class="line.pingStatusClass">{{ line.pingText }}</span>
            </div>
          </div>
        </div>

        <!-- Right Column: 3-Net Loss History Cells + Live % -->
        <div class="v3-net-col v3-net-col-loss" data-net-section="loss">
          <div class="v3-net-col-head">
            <svg viewBox="0 0 16 16" class="v3-net-col-ico" aria-hidden="true">
              <path d="M8 1.8L13.2 4V7.8C13.2 11 11 13.4 8 14.4C5 13.4 2.8 11 2.8 7.8V4L8 1.8Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
              <line x1="5.8" y1="6.2" x2="10.2" y2="10.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
            </svg>
            <span class="v3-net-col-title">{{ t('netLossRow') }}</span>
            <span class="v3-net-cycle-badge num" data-cycle-badge="loss">{{ t('threeNetCyclesBadge', { n: historyCycles }) }}</span>
          </div>
          <div class="v3-split-list">
            <div
              v-for="line in activeLines"
              :key="`loss-${line.key}`"
              class="v3-split-row v3-loss-row"
              :class="{ 'is-timeout': line.isLossTimeout }"
              :data-carrier="line.key"
            >
              <span class="v3-line-name">{{ line.name }}</span>
              <svg
                viewBox="0 0 84 16"
                class="v3-loss-history-svg"
                data-viz="loss-history"
                :data-cycles="historyCycles"
                role="img"
                :aria-label="`${line.name} ${t('netLossRow')} ${line.lossText || '—'}`"
              >
                <rect
                  v-for="cell in line.lossCells"
                  :key="cell.idx"
                  :x="cell.x"
                  :y="cell.y"
                  :width="cell.w"
                  :height="cell.h"
                  rx="1.4"
                  :class="[`v3-hbar-${cell.state}`, { 'is-latest': cell.isLatest }]"
                  :data-tier="cell.state"
                ><title>{{ cell.tip }}</title></rect>
              </svg>
              <span
                class="v3-line-loss num"
                :class="[line.lossStatusClass, { 'is-severe': line.lossWarn }]"
              >
                {{ line.lossText || '—' }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="v3-threenet-legend" data-threenet-legend="3-tier">
        <span class="v3-threenet-legend-item"><i class="v3-legend-dot is-good"></i>{{ t('legendGood') }}</span>
        <span class="v3-threenet-legend-item"><i class="v3-legend-dot is-warn"></i>{{ t('legendWarn') }}</span>
        <span class="v3-threenet-legend-item"><i class="v3-legend-dot is-danger"></i>{{ t('legendDanger') }}</span>
      </div>

      <!-- 3-Lane Health Matrix (Dynamic Backend Window + On-Demand 48h Toggle) -->
      <div v-if="!compact && hasPingSparkline" class="v3-sparkline-wrap">
        <PingSparkline
          :ping-window="server.ping"
          :loss-window="server.loss"
          :active-keys="activeLineKeys"
          :line-names="lineNameMap"
          :server-id="String(server.id)"
          :source-base="sourceBase"
        />
      </div>
    </section>

    <!-- Optional Secondary Metrics Footer (TCP/UDP, Swap, Total Rx/Tx) -->
    <footer v-if="!compact && configState.themeOptions.showSecondaryMetrics" class="v3-card-secondary num">
      <span>TCP {{ server.tcp_conn ?? server.tcp_count ?? 0 }} / UDP {{ server.udp_conn ?? server.udp_count ?? 0 }}</span>
      <span v-if="Number(server.swap_total || 0) > 0">Swap {{ fmtMB(server.swap_used) }}/{{ fmtMB(server.swap_total) }}</span>
      <span>Σ ↑{{ fmtBytes(totalTx) }} ↓{{ fmtBytes(totalRx) }}</span>
    </footer>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import KineticNumber from './KineticNumber.vue';
import OsIcon from './OsIcon.vue';
import PingSparkline from './PingSparkline.vue';
import RegionFlag from './RegionFlag.vue';
import { configState } from '../stores/configStore.js';
import { getServerSourceBase, serversState } from '../stores/serversStore.js';
import { ARCHETYPE_META, getDeviceDna } from '../utils/deviceDna.js';
import {
  calcMonthlyUsedBytes,
  calcUptimeHours,
  fmtBytes,
  fmtExpireDateStr,
  fmtExpireDays,
  fmtMB,
  fmtSpeed,
  fmtTrafficLimit,
  fmtUptime,
  formatBillingCycle,
  formatPriceInfo,
  getActiveLines,
  getMaxLoss,
  getTrafficCalcMode,
  getTrafficRatio,
  isFlagOn,
  isServerOnline,
  parseLimitBytes,
  parseLoadTriplet,
} from '../utils/format.js';
import {
  classifyLossTier,
  classifyPingTier,
  getQuotaTier,
  statusClassExpire,
  statusClassLoad,
  statusClassLoss,
  statusClassPing,
  statusClassResource,
  statusClassSpeed,
  statusColorVar,
} from '../utils/statusColor.js';
import { useI18n } from '../composables/useI18n.js';

const props = defineProps({
  server: { type: Object, required: true },
  compact: { type: Boolean, default: false },
  index: { type: Number, default: 1 },
  isSpotlight: { type: Boolean, default: false },
});

const router = useRouter();
const { lang, t } = useI18n();

const designLang = computed(() => configState.themeOptions.designLanguage || 'claude-editorial');
const sourceBase = computed(() => getServerSourceBase(props.server.id));
const online = computed(() => isServerOnline(props.server, serversState.nowTs));
const dna = computed(() => getDeviceDna(props.server, configState.themeOptions.nodeProfiles));
const serialLabel = computed(() => String(props.index || 1).padStart(2, '0'));

const safeDomId = computed(() => String(props.server.id || props.index || 'n').replace(/[^a-zA-Z0-9_-]/g, '_'));
const ramClipId = computed(() => `v3RamClip_${safeDomId.value}`);
const ramGradId = computed(() => `v3RamGrad_${safeDomId.value}`);

const cardVars = computed(() => {
  const vars = {
    '--node-morandi': dna.value.morandi,
    '--node-seed-hue': String(dna.value.seedHue),
  };
  if (dna.value.accent) {
    vars['--card-accent'] = dna.value.accent;
  }
  return vars;
});

const archetypeMeta = computed(() => ARCHETYPE_META[dna.value.archetype] || ARCHETYPE_META['nano-pod']);
const archetypeShort = computed(() =>
  lang.value === 'en' ? archetypeMeta.value.shortEn : archetypeMeta.value.shortZh
);

// Core hardware metrics + 4-Tier semantic colors
const cpuCores = computed(() => Math.max(1, Number(props.server.cpu_cores || 1)));
const cpuPct = computed(() => Number(props.server.cpu || 0));
const cpuArcPct = computed(() => clampPct(cpuPct.value));

const memPct = computed(() => {
  const tot = Number(props.server.ram_total || 0);
  return tot > 0 ? (Number(props.server.ram_used || 0) / tot) * 100 : 0;
});
const memArcPct = computed(() => clampPct(memPct.value));
const swapPct = computed(() => {
  const tot = Number(props.server.swap_total || 0);
  const used = Number(props.server.swap_used || 0);
  return tot > 0 && used > 0 ? clampPct((used / tot) * 100) : 0;
});

const diskPct = computed(() => {
  const tot = Number(props.server.disk_total || 0);
  return tot > 0 ? (Number(props.server.disk_used || 0) / tot) * 100 : 0;
});

const loadTriplet = computed(() => parseLoadTriplet(props.server));
const loadNum = computed(() => loadTriplet.value.l1);
const compactHwCells = computed(() => [
  { k: 'cpu', label: t('cpu'), val: cpuPct.value, dec: 1, unit: '%', sub: `${cpuCores.value}C · ${cpuStateWord.value}`, bar: cpuArcPct.value, cls: cpuStatusClass.value, color: cpuStrokeVar.value },
  { k: 'ram', label: t('memory'), val: memPct.value, dec: 0, unit: '%', sub: ramSubText.value, bar: memArcPct.value, cls: memStatusClass.value, color: memStrokeVar.value },
  { k: 'disk', label: t('disk'), val: diskPct.value, dec: 0, unit: '%', sub: diskSubText.value, bar: clampPct(diskPct.value), cls: diskStatusClass.value, color: diskStrokeVar.value },
  { k: 'load', label: t('colLoad'), val: loadNum.value, dec: 2, unit: '', sub: `${cpuCores.value}C · ${loadRatioPct.value}%`, bar: Math.min(100, loadRatioPct.value), cls: loadStatusClass.value, color: loadStrokeVar.value },
]);

const cpuStatusClass = computed(() => statusClassResource(cpuPct.value, online.value));
const memStatusClass = computed(() => statusClassResource(memPct.value, online.value));
const diskStatusClass = computed(() => statusClassResource(diskPct.value, online.value));
const loadStatusClass = computed(() => statusClassLoad(loadNum.value, cpuCores.value, online.value));

const cpuStrokeVar = computed(() => statusColorVar(cpuStatusClass.value));
const memStrokeVar = computed(() => statusColorVar(memStatusClass.value));
const diskStrokeVar = computed(() => statusColorVar(diskStatusClass.value));
const loadStrokeVar = computed(() => statusColorVar(loadStatusClass.value));

const ramSubText = computed(() => `${fmtMB(props.server.ram_used)}/${fmtMB(props.server.ram_total)}`);
const diskSubText = computed(() => `${fmtMB(props.server.disk_used)}/${fmtMB(props.server.disk_total)}`);

function polarPoint(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function arcPath(cx, cy, r, startDeg, endDeg) {
  const sweep = Math.max(0.5, endDeg - startDeg);
  const start = polarPoint(cx, cy, r, startDeg);
  const end = polarPoint(cx, cy, r, startDeg + sweep);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

// 1. CPU 16-Bar Precision Spectrum Pulse Meter
const cpuStateWord = computed(() => {
  if (!online.value) return t('offline');
  const p = cpuPct.value;
  if (p >= 85) return t('cpuStateDanger');
  if (p >= 65) return t('cpuStateWarn');
  if (p >= 35) return t('cpuStateNormal');
  return t('cpuStateIdle');
});

const cpuSpectrumBars = computed(() => {
  const count = 16;
  const pct = clampPct(cpuPct.value);
  const exactLit = online.value ? (pct / 100) * count : 0;
  const fullLit = Math.floor(exactLit);
  const frac = exactLit - fullLit;
  const bars = [];
  for (let i = 0; i < count; i += 1) {
    const lit = online.value && (i < fullLit || (i === fullLit && frac >= 0.15) || (pct > 0 && i === 0));
    const baseH = 11 + Math.round((i / (count - 1)) * 12);
    const opacity = !lit
      ? 0.42
      : i < fullLit
        ? 0.92
        : Math.max(0.48, Math.min(0.92, 0.48 + frac * 0.44));
    bars.push({
      idx: i,
      x: (2 + i * 12.4).toFixed(1),
      h: baseH,
      lit,
      opacity: opacity.toFixed(2),
    });
  }
  return bars;
});

// 2. RAM Wide Horizontal Liquid Tank + Swap Bar
const ramFillW = computed(() => {
  if (!online.value || memArcPct.value <= 0) return 0;
  return Math.max(4, Math.min(197, (memArcPct.value / 100) * 197));
});

const swapBarW = computed(() => {
  if (!online.value || swapPct.value <= 0) return 0;
  return Math.max(6, Math.min(198, (swapPct.value / 100) * 198));
});

// 3. Disk Single-Row 20-Cell Precision SSD Sector Matrix (5% per cell)
const diskLitCount = computed(() => {
  const p = clampPct(diskPct.value);
  if (!online.value || p <= 0) return 0;
  return Math.min(20, Math.max(1, Math.round((p / 100) * 20)));
});

const diskSectors = computed(() =>
  Array.from({ length: 20 }, (_, idx) => ({
    idx,
    x: (1 + idx * 9.95).toFixed(2),
    lit: online.value && idx < diskLitCount.value,
  }))
);

// 4. Load 180° 4-Zone Dial + 3 Horizontal Pressure Bars (1m / 5m / 15m)
const loadRatioClamped = computed(() => {
  const r = loadNum.value / cpuCores.value;
  return Math.max(0, Math.min(1.25, Number.isFinite(r) ? r : 0));
});
const loadRatioPct = computed(() => Math.round((loadNum.value / cpuCores.value) * 100));
const loadDialSweep = computed(() => Math.round((loadRatioClamped.value / 1.25) * 180));
const loadNeedleAngle = computed(() => Math.round(-90 + (loadRatioClamped.value / 1.25) * 180));

const loadTrendBars = computed(() => {
  const { l1, l5, l15 } = loadTriplet.value;
  const vals = [
    { id: '1m', v: l1, opacity: 0.96 },
    { id: '5m', v: l5 !== null ? l5 : l1, opacity: 0.84 },
    { id: '15m', v: l15 !== null ? l15 : l1, opacity: 0.72 },
  ];
  return vals.map((item) => {
    const num = Number(item.v || 0);
    const ratio = Math.max(0, Math.min(1.25, num / cpuCores.value));
    const pct = online.value ? Math.max(4, Math.min(100, Math.round((ratio / 1.25) * 100))) : 0;
    const cls = statusClassLoad(num, cpuCores.value, online.value);
    return {
      id: item.id,
      pct,
      valText: num.toFixed(2),
      colorVar: statusColorVar(cls),
      opacity: item.opacity,
    };
  });
});

// Lifecycle: Reset Day, Uptime, Expire Date & Renewal Price
const resetDay = computed(() => {
  const raw = Number(props.server.reset_day ?? props.server.traffic_reset_day);
  return Number.isFinite(raw) && raw >= 1 && raw <= 31 ? Math.floor(raw) : null;
});

const resetDaysLeft = computed(() => {
  const d = resetDay.value;
  if (!d) return null;
  const now = new Date(serversState.nowTs);
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();
  const daysInThisMonth = new Date(y, m + 1, 0).getDate();
  const targetThisMonth = Math.min(d, daysInThisMonth);
  if (today <= targetThisMonth) {
    return targetThisMonth - today;
  }
  const daysInNextMonth = new Date(y, m + 2, 0).getDate();
  const targetNextMonth = Math.min(d, daysInNextMonth);
  return (daysInThisMonth - today) + targetNextMonth;
});

const resetDaysText = computed(() => {
  if (resetDaysLeft.value === null) return '';
  if (resetDaysLeft.value === 0) return t('resetToday');
  return t('resetInDaysFmt', { n: resetDaysLeft.value });
});

const uptimeHours = computed(() => calcUptimeHours(props.server.boot_time, serversState.nowTs));
const uptimeUnit = computed(() => (lang.value === 'zh' ? ' 小时' : ' h'));
const uptimeTooltip = computed(() =>
  online.value ? fmtUptime(props.server.boot_time, lang.value, serversState.nowTs) : t('offline')
);

const uptimeStatusClass = computed(() => {
  if (!online.value) return 'status-muted';
  const bt = Number(props.server.boot_time);
  if (!Number.isFinite(bt) || bt <= 0) return 'status-good';
  const ms = bt < 1e12 ? bt * 1000 : bt;
  const diffHours = Math.max(0, serversState.nowTs - ms) / 3600000;
  if (diffHours >= 24) return 'status-good';
  if (diffHours >= 1) return 'status-normal';
  return 'status-warn';
});

const showExpireModule = computed(() => isFlagOn(serversState.sysConfig?.show_expire));
const expireDays = computed(() => fmtExpireDays(props.server.expire_date, serversState.nowTs));
const expireInfo = computed(() => {
  const dateStr = fmtExpireDateStr(props.server.expire_date);
  if (!dateStr || expireDays.value === null) {
    return {
      state: 'perpetual',
      dateText: t('expirePerpetual'),
      badgeText: '',
      statusClass: 'status-muted',
    };
  }
  const d = expireDays.value;
  const cls = statusClassExpire(d);
  if (d < 0) {
    return {
      state: 'expired',
      dateText: dateStr,
      badgeText: t('expired'),
      statusClass: 'status-danger',
    };
  }
  return {
    state: d <= 7 ? 'danger' : d <= 30 ? 'warn' : 'good',
    dateText: dateStr,
    badgeText: `${d}${t('daysLeft')}`,
    statusClass: cls,
  };
});

const showPriceModule = computed(() => isFlagOn(serversState.sysConfig?.show_price));
const lifecycleCount = computed(() => {
  let n = 1; // uptime always shown
  if (showExpireModule.value) n += 1;
  if (showPriceModule.value) n += 1;
  if (resetDay.value) n += 1;
  return n;
});
const priceInfo = computed(() => {
  const autoRenewal = isFlagOn(props.server.auto_renewal);
  if (isFlagOn(props.server.is_free)) {
    return {
      kind: 'free',
      text: t('freeBadge'),
      statusClass: 'status-good',
      valClass: 'status-good',
      autoRenewal: false,
    };
  }
  const info = formatPriceInfo(props.server);
  if (info.kind === 'free') {
    return {
      kind: 'free',
      text: t('freeBadge'),
      statusClass: 'status-good',
      valClass: 'status-good',
      autoRenewal: false,
    };
  }
  if (info.kind === 'paid') {
    const cycleText = formatBillingCycle(info.cycle, lang.value, false);
    return {
      kind: 'paid',
      text: `${info.currency}${info.amount}${cycleText}`,
      statusClass: 'status-normal',
      valClass: '',
      autoRenewal,
    };
  }
  const periodLabel = formatBillingCycle(props.server.billing_cycle, lang.value, true);
  return {
    kind: 'unset',
    text: periodLabel ? `${t('priceUnpriced')} · ${periodLabel}` : t('priceUnpriced'),
    statusClass: 'status-muted',
    valClass: 'status-muted',
    autoRenewal,
  };
});

const totalTx = computed(() => Number(props.server.net_tx ?? props.server.net_out_total ?? props.server.tx_total ?? 0));
const totalRx = computed(() => Number(props.server.net_rx ?? props.server.net_in_total ?? props.server.rx_total ?? 0));

const upSpeedClass = computed(() => statusClassSpeed(props.server.net_out_speed, 'up', online.value));
const downSpeedClass = computed(() => statusClassSpeed(props.server.net_in_speed, 'down', online.value));

function speedIntensity(bps) {
  const n = Number(bps || 0);
  if (!online.value || !Number.isFinite(n) || n <= 0) return 0;
  const logVal = Math.log10(Math.max(1024, n)) - 3;
  return Math.max(8, Math.min(100, Math.round((logVal / 5) * 100)));
}
const downIntensityPct = computed(() => speedIntensity(props.server.net_in_speed));
const upIntensityPct = computed(() => speedIntensity(props.server.net_out_speed));

const specSummary = computed(() => {
  const parts = [];
  if (props.server.os) parts.push(props.server.os);
  if (props.server.cpu_cores) parts.push(`${props.server.cpu_cores}C`);
  if (props.server.ram_total) parts.push(fmtMB(props.server.ram_total));
  if (props.server.arch) parts.push(props.server.arch);
  return parts.join(' · ') || 'Linux VPS';
});

const ipStackLabel = computed(() => {
  const v4 = isFlagOn(props.server.ip_v4) || isFlagOn(props.server.ipv4);
  const v6 = isFlagOn(props.server.ip_v6) || isFlagOn(props.server.ipv6);
  if (v4 && v6) return 'V4·V6';
  if (v4) return 'V4';
  if (v6) return 'V6';
  return '';
});

const monthlyUsed = computed(() => calcMonthlyUsedBytes(props.server));
const trafficLimitBytes = computed(() => parseLimitBytes(props.server.traffic_limit));
const trafficLimitText = computed(() => fmtTrafficLimit(props.server.traffic_limit));
const showTrafficQuota = computed(
  () => isFlagOn(serversState.sysConfig?.show_tf) && trafficLimitBytes.value > 0
);
const trafficRatio = computed(() => getTrafficRatio(props.server));
const quotaTier = computed(() => getQuotaTier(trafficRatio.value, online.value));
const quotaRemainBytes = computed(() => Math.max(0, trafficLimitBytes.value - monthlyUsed.value));
const quotaOverageBytes = computed(() => Math.max(0, monthlyUsed.value - trafficLimitBytes.value));

const quotaModeLabel = computed(() => {
  const mode = getTrafficCalcMode(props.server);
  if (mode === 'tx') return t('quotaModeTx');
  if (mode === 'rx') return t('quotaModeRx');
  if (mode === 'max') return t('quotaModeMax');
  return t('quotaModeTotal');
});

const unlimitedTxBytes = computed(() => {
  const m = Number(props.server.net_tx_monthly || 0);
  return m > 0 ? m : totalTx.value;
});
const unlimitedRxBytes = computed(() => {
  const m = Number(props.server.net_rx_monthly || 0);
  return m > 0 ? m : totalRx.value;
});
const unlimitedTotalBytes = computed(() => unlimitedTxBytes.value + unlimitedRxBytes.value);

const historyCycles = computed(() => configState.themeOptions.threeNetHistoryCycles || 12);

function fmtCycleTime(b) {
  const raw = b && (b.ts ?? b.time ?? b.t);
  if (raw == null || raw === '') return '';
  if (typeof raw === 'string' && /^\d{2}:\d{2}/.test(raw)) return raw.slice(0, 5);
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) {
    const d = new Date(n > 1e12 ? n : n * 1000);
    if (!Number.isNaN(d.getTime())) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return '';
}

function buildHistoryStrip(isLoss, key, name, liveState, fallbackTimeout, cycles) {
  const list = Array.isArray(props.server[isLoss ? 'loss' : 'ping']) ? props.server[isLoss ? 'loss' : 'ping'] : [];
  const hasLive = liveState?.state === 'value' || liveState?.state === 'timeout' || (isLoss && fallbackTimeout);
  const slice = list.length > 0 ? list.slice(-cycles) : (hasLive ? [{}] : []);
  const pad = Math.max(0, cycles - slice.length);
  const step = 84 / cycles;
  const gap = cycles >= 12 ? 1.8 : 2.4;
  const w = +(step - gap).toFixed(2);
  const out = [];
  for (let i = 0; i < cycles; i += 1) {
    const x = +(i * step + gap / 2).toFixed(2);
    const isLatest = i === cycles - 1;
    if (i < pad) {
      out.push({ idx: i, x, y: isLoss ? 5 : 11.5, w, h: isLoss ? 6 : 3.5, state: 'empty', isLatest: false, tip: `${name} · ${t('threeNetUnsampled')}` });
      continue;
    }
    const b = slice[i - pad];
    const ts = fmtCycleTime(b);
    const pfx = ts ? `${ts} · ` : '';
    let val;
    if (isLatest && hasLive) {
      val = liveState?.state === 'value' ? Number(liveState.value) : null;
    } else {
      const r = b?.[key];
      val = (r === undefined || r === false) ? undefined : (r === null || r === -1 ? null : Number(r));
    }
    if (val === undefined) {
      out.push({ idx: i, x, y: isLoss ? 5 : 11.5, w, h: isLoss ? 6 : 3.5, state: 'empty', isLatest: false, tip: `${pfx}${name} · ${t('threeNetUnsampled')}` });
    } else if (val === null || !Number.isFinite(val) || val < 0) {
      out.push({ idx: i, x, y: isLoss ? 3 : 10.5, w, h: isLoss ? 10 : 4.5, state: 'timeout', isLatest, tip: `${pfx}${name} · ${t('timeout')} · ${t('threeNetTierBad')}` });
    } else if (isLoss) {
      const { tier, tierKey } = classifyLossTier(val);
      out.push({ idx: i, x, y: 2, w, h: 12, state: tier, isLatest, tip: `${pfx}${name} · ${val.toFixed(1)}% · ${t(tierKey)}` });
    } else {
      const { tier, tierKey } = classifyPingTier(val);
      const h = +(3.5 + Math.min(1, Math.max(0, val / 320)) * 10.5).toFixed(2);
      out.push({ idx: i, x, y: +(15 - h).toFixed(2), w, h, state: tier, isLatest, tip: `${pfx}${name} · ${Math.round(val)}ms · ${t(tierKey)}` });
    }
  }
  return out;
}

// Strict R-09 3-state semantics + M12 Recent X Cycles History Bars & Loss Cells
const activeLines = computed(() => {
  if (!isFlagOn(serversState.sysConfig?.show_three_net_details)) return [];
  const rawLines = getActiveLines(props.server, configState.raw);
  const cycles = historyCycles.value;
  return rawLines.map((line) => {
    const isTimeout = line.ping?.state === 'timeout';
    const pingVal = line.ping?.state === 'value' ? Number(line.ping.value) : null;
    const pingText = isTimeout
      ? t('timeout')
      : pingVal !== null
        ? `${Math.round(pingVal)}ms`
        : '—';

    let lossText = '';
    let lossPct = 0;
    let lossWarn = false;
    let lossMild = false;
    const hasLossValue = line.loss?.state === 'value';
    const isLossTimeout = line.loss?.state === 'timeout' || (!hasLossValue && isTimeout);
    if (hasLossValue) {
      lossPct = Number(line.loss.value);
      lossText = `${lossPct.toFixed(1)}%`;
      lossWarn = lossPct > 15;
      lossMild = lossPct > 0 && lossPct <= 15;
    } else if (isLossTimeout) {
      lossText = t('timeout');
    }

    const lossStatusClass = hasLossValue
      ? statusClassLoss(line.loss, online.value)
      : (isLossTimeout ? (online.value ? 'status-danger' : 'status-muted') : 'status-muted');

    return {
      key: line.key,
      name: line.name,
      pingVal,
      pingText,
      lossText,
      lossPct,
      isTimeout,
      isLossTimeout,
      lossWarn,
      lossMild,
      pingStatusClass: statusClassPing(line.ping, online.value),
      lossStatusClass,
      latencyBars: buildHistoryStrip(false, line.key, line.name, line.ping, false, cycles),
      lossCells: buildHistoryStrip(true, line.key, line.name, line.loss, isTimeout, cycles),
    };
  });
});

const activeLineKeys = computed(() => activeLines.value.map((l) => l.key));
const lineNameMap = computed(() => {
  const map = {};
  for (const l of activeLines.value) map[l.key] = l.name;
  return map;
});
const hasHighLoss = computed(() => getMaxLoss(props.server) > 15);
const showThreeNetSection = computed(() => activeLines.value.length > 0);
const hasPingSparkline = computed(
  () =>
    (Array.isArray(props.server.ping) && props.server.ping.length > 1) ||
    (Array.isArray(props.server.loss) && props.server.loss.length > 1)
);

function clampPct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function goDetail() {
  router.push(`/server/${props.server.id}`);
}
</script>
