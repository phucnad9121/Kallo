<template>
  <div class="workspace-page space-y-5 min-w-0">
    <!-- Top Workspace Header -->
    <div class="shrink-0 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-stone-900 tracking-tight">Bàn làm việc</h1>
        <p class="text-sm text-stone-500 mt-1">
          Chọn khách hàng, thực hiện cuộc gọi và lưu nội dung trao đổi.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <div
          v-if="sp.isOnline"
          class="inline-flex items-center bg-white border border-stone-200 rounded-full p-1 text-xs font-semibold shadow-xs"
        >
          <button
            type="button"
            @click="sp.setAgentStatus('available')"
            class="px-3 py-1 rounded-full transition inline-flex items-center gap-1.5"
            :class="sp.agentStatus === 'available' ? 'bg-accent text-white' : 'text-stone-600 hover:text-stone-900'"
          >
            <i class="fa-solid fa-circle-check text-[11px]"></i>
            <span>Sẵn sàng</span>
          </button>
          <button
            type="button"
            @click="sp.setAgentStatus('break')"
            class="px-3 py-1 rounded-full transition inline-flex items-center gap-1.5"
            :class="sp.agentStatus === 'break' ? 'bg-amber-500 text-white' : 'text-stone-600 hover:text-stone-900'"
          >
            <i class="fa-solid fa-mug-hot text-[11px]"></i>
            <span>Tạm nghỉ</span>
          </button>
        </div>

        <BaseButton variant="secondary" size="sm" icon="fa-solid fa-user-plus" @click="showAddForm = !showAddForm">
          {{ showAddForm ? 'Đóng biểu mẫu' : 'Thêm khách hàng' }}
        </BaseButton>
      </div>
    </div>

    <!-- Inline Add Customer Drawer -->
    <BaseCard v-if="showAddForm" class="workspace-add-form !h-auto shrink-0" title="Thêm hồ sơ khách hàng mới" icon="fa-solid fa-user-plus">
      <form @submit.prevent="addCustomer" class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5 items-end">
        <BaseInput v-model="newCust.name" label="Họ và tên" placeholder="Nguyễn Văn A" icon="fa-solid fa-user" required />
        <BaseInput v-model="newCust.phone" label="Số điện thoại / Ext" placeholder="102" icon="fa-solid fa-phone" required />
        <BaseInput v-model="newCust.company" label="Công ty" placeholder="Công ty ABC" icon="fa-solid fa-building" />
        <BaseSelect v-model="newCust.tier" label="Phân hạng" icon="fa-solid fa-star">
          <option value="Mới">Mới</option>
          <option value="Thân thiết">Thân thiết</option>
          <option value="VIP">VIP</option>
        </BaseSelect>
        <BaseButton type="submit" icon="fa-solid fa-check" :loading="savingCustomer">Lưu khách hàng</BaseButton>
      </form>
    </BaseCard>

    <div v-if="customerError && !customersFailed" role="alert" class="shrink-0 flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-2xl">
      <i class="fa-solid fa-circle-exclamation"></i>
      <span>{{ customerError }}</span>
    </div>

    <!-- Hai cột phụ cố định, ưu tiên chiều rộng cho hồ sơ ở giữa. -->
    <div class="workspace-columns grid grid-cols-1 gap-4 items-start lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_300px] 2xl:grid-cols-[270px_minmax(0,1fr)_320px]">
      <aside aria-label="Danh sách khách hàng" class="workspace-directory order-2 xl:order-1 min-w-0 bg-white border border-stone-200 rounded-3xl overflow-hidden flex flex-col xl:sticky xl:top-5">
        <div class="shrink-0 p-4 border-b border-stone-100 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-semibold text-stone-900">Khách hàng</h2>
            <span class="text-xs text-stone-500">{{ filteredCustomers.length }} / {{ customers.length }}</span>
          </div>
          <div class="relative">
            <i class="fa-solid fa-magnifying-glass text-xs text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
            <input
              v-model="search"
              type="text"
              placeholder="Tìm tên, số, công ty..."
              class="w-full bg-stone-50 border border-stone-200 rounded-full pl-9 pr-3.5 py-2 text-xs text-stone-700 focus:outline-none focus:bg-white focus:border-accent transition"
            />
          </div>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="t in ['Tất cả', 'VIP', 'Thân thiết', 'Mới']"
              :key="t"
              type="button"
              @click="tierFilter = t"
              class="px-2 xl:px-1.5 2xl:px-2 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition"
              :class="tierFilter === t ? 'bg-accent text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200 hover:text-accent-ink'"
            >
              {{ t }}
            </button>
          </div>
        </div>

        <div tabindex="0" aria-label="Cuộn danh sách khách hàng" class="workspace-customer-list divide-y divide-stone-100 max-h-80 xl:max-h-[calc(100dvh-21rem)] overflow-y-auto">
          <div
            v-for="c in filteredCustomers"
            :key="c.id"
            class="px-3 py-1.5 transition flex flex-wrap items-center justify-between gap-1 border-l-2"
            :class="selectedId === c.id ? 'bg-accent-soft border-l-accent' : 'hover:bg-stone-50 border-l-transparent'"
          >
            <button type="button" :aria-pressed="selectedId === c.id" @click="selectedId = c.id" class="flex flex-1 items-center gap-2.5 min-w-0 text-left py-2 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
              <span
                class="w-9 h-9 rounded-full text-xs font-bold flex items-center justify-center shrink-0"
                :class="selectedId === c.id ? 'bg-accent text-white' : 'bg-stone-100 text-stone-600'"
              >
                {{ initials(c.name) }}
              </span>
              <span class="min-w-0">
                <span class="block text-xs font-bold text-stone-900 truncate">{{ c.name }}</span>
                <span class="block text-[11px] text-stone-500 truncate">{{ c.company || 'Khách lẻ' }}</span>
                <span class="block font-mono text-[11px] font-semibold text-stone-800">{{ c.phone }}</span>
              </span>
            </button>
            <button
              type="button"
              @click="callNumber(c.phone)"
              :disabled="callBusy"
              :aria-label="`Gọi ${c.name}`"
              :title="`Gọi ${c.name}`"
              class="w-8 h-8 rounded-full bg-white text-stone-600 hover:bg-accent hover:text-white flex items-center justify-center transition shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <i class="fa-solid text-xs" :class="sp.pendingTarget === c.phone ? 'fa-spinner fa-spin' : 'fa-phone'"></i>
            </button>
            <p v-if="sp.dialIssue?.target === c.phone && selectedCustomer?.id !== c.id" role="alert" class="basis-full pb-1 text-xs text-red-700"><i class="fa-solid fa-circle-exclamation mr-1"></i>{{ sp.dialIssue.message }}</p>
          </div>

          <EmptyState
            v-if="!filteredCustomers.length && !customersLoading && !customersFailed"
            icon="fa-solid fa-address-book"
            :title="customers.length ? 'Không tìm thấy khách hàng' : 'Danh bạ đang trống'"
            :description="customers.length ? 'Thử từ khóa khác hoặc bấm Thêm khách hàng.' : 'Bấm Thêm khách hàng để tạo hồ sơ đầu tiên.'"
          />
        </div>
      </aside>

      <!-- PANE 2: Customer Profile, Care Notes & Real Call History (5 cols) -->
      <section aria-label="Hồ sơ và chăm sóc khách hàng" tabindex="0" class="workspace-details order-3 xl:order-2 min-w-0 space-y-4">
        <!-- Unknown Incoming Caller Banner -->
        <div
          v-if="unknownCallerNumber"
          class="rounded-3xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div class="flex items-center gap-3">
            <span class="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <i class="fa-solid fa-phone-volume"></i>
            </span>
            <div>
              <div class="text-xs font-bold text-amber-900">Số lạ đang gọi: <span class="font-mono">{{ unknownCallerNumber }}</span></div>
              <div class="text-[11px] text-amber-700">Chưa có hồ sơ trong danh bạ khách hàng</div>
            </div>
          </div>
          <BaseButton size="sm" icon="fa-solid fa-user-plus" @click="prefillNewCustomer(unknownCallerNumber)">
            Lưu hồ sơ
          </BaseButton>
        </div>

        <template v-if="selectedCustomer">
          <!-- Profile Header Card -->
          <div class="bg-white border border-stone-200 rounded-3xl p-5 space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-11 h-11 rounded-2xl bg-stone-100 text-stone-800 text-sm font-bold flex items-center justify-center shrink-0">
                  {{ initials(selectedCustomer.name) }}
                </span>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <h2 class="text-base font-bold text-stone-900 break-words">{{ selectedCustomer.name }}</h2>
                    <BaseBadge :tone="selectedCustomer.tier === 'VIP' ? 'warning' : 'neutral'" icon="fa-solid fa-star">
                      {{ selectedCustomer.tier }}
                    </BaseBadge>
                  </div>
                  <div class="text-xs text-stone-500 mt-0.5">{{ selectedCustomer.company || 'Khách hàng cá nhân' }}</div>
                  <div class="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-stone-600">
                    <span class="font-mono font-bold text-stone-800">
                      <i class="fa-solid fa-phone mr-1"></i>{{ selectedCustomer.phone }}
                    </span>
                    <span v-if="selectedCustomer.email" class="break-all">
                      <i class="fa-regular fa-envelope mr-1 text-stone-400"></i>{{ selectedCustomer.email }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <BaseButton v-if="auth.role !== 'agent'" variant="ghost" icon="fa-solid fa-trash" size="sm" @click="removeCustomer(selectedCustomer.id)">
                  {{ confirmDelete === selectedCustomer.id ? 'Bấm lần nữa để xóa' : 'Xóa' }}
                </BaseButton>
                <BaseButton icon="fa-solid fa-phone" size="sm" :loading="sp.pendingTarget === selectedCustomer.phone" :disabled="callBusy" @click="callNumber(selectedCustomer.phone)">
                  {{ sp.pendingTarget === selectedCustomer.phone ? 'Đang kết nối...' : 'Gọi khách hàng' }}
                </BaseButton>
              </div>
            </div>
            <p v-if="sp.dialIssue?.target === selectedCustomer.phone" role="alert" class="text-xs text-red-700"><i class="fa-solid fa-circle-exclamation mr-1"></i>{{ sp.dialIssue.message }}</p>
          </div>

          <nav aria-label="Nội dung chăm sóc khách hàng" class="flex gap-1 p-1 bg-stone-100/80 rounded-2xl">
            <button
              v-for="tab in activityTabs"
              :key="tab.id"
              type="button"
              :aria-pressed="activePanel === tab.id"
              class="flex flex-1 items-center justify-center gap-1.5 px-1.5 sm:px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              :class="activePanel === tab.id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-900'"
              @click="activePanel = tab.id"
            >
              <i :class="tab.icon" class="hidden sm:inline"></i>
              {{ tab.label }}
              <span v-if="tab.id === 'callbacks' && pendingCallbacks.length" class="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[11px]">{{ pendingCallbacks.length }}</span>
            </button>
          </nav>

          <!-- Care Notes Card -->
          <BaseCard v-if="activePanel === 'notes'" class="!h-auto" title="Ghi chú chăm sóc" icon="fa-solid fa-note-sticky">
            <div class="space-y-3">
              <form @submit.prevent="addNote" class="space-y-2.5">
                <label for="workspace-care-note" class="block text-xs font-medium text-stone-600">Nội dung trao đổi</label>
                <textarea
                  id="workspace-care-note"
                  v-model="noteDraft"
                  rows="3"
                  placeholder="Nhập ghi chú cuộc gọi, lịch hẹn gọi lại..."
                  class="w-full resize-y bg-stone-50 border border-stone-200 rounded-2xl px-3.5 py-3 text-sm text-stone-800 focus:outline-none focus:bg-white focus:border-stone-500"
                ></textarea>
                <div class="flex justify-end">
                  <BaseButton type="submit" size="sm" icon="fa-solid fa-check" :disabled="!noteDraft.trim()" :loading="savingNote">Lưu ghi chú</BaseButton>
                </div>
              </form>

              <div v-if="selectedCustomer.notes.length" class="workspace-record-list space-y-2 max-h-72 overflow-auto pr-1 border-t border-stone-100 pt-3">
                <div
                  v-for="n in selectedCustomer.notes"
                  :key="n.id"
                  class="p-3 rounded-2xl bg-stone-50 border border-stone-100 text-xs space-y-1"
                >
                  <div class="text-stone-700 leading-relaxed whitespace-pre-line break-words">{{ n.text }}</div>
                  <div class="text-[10px] text-stone-400">
                    <i class="fa-regular fa-clock mr-1"></i>{{ dateTime(n.created_at) }}, {{ noteAuthor(n.created_by) }}
                  </div>
                </div>
              </div>
              <p v-else class="text-xs text-stone-400 italic">Chưa có ghi chú chăm sóc nào cho khách hàng này.</p>
            </div>
          </BaseCard>

          <!-- Real Call History for This Customer -->
          <BaseCard
            v-if="activePanel === 'history'"
            class="!h-auto"
            title="Lịch sử cuộc gọi"
            :subtitle="`Các cuộc gọi liên quan tới số ${selectedCustomer.phone}`"
            icon="fa-solid fa-clock-rotate-left"
          >
            <template #actions>
              <RouterLink :to="{ path: '/app/calls', query: { q: selectedCustomer.phone } }" class="text-[13px] font-semibold text-accent-ink hover:underline">Xem tất cả</RouterLink>
            </template>
            <div v-if="customerCalls.length" class="space-y-2">
              <div
                v-for="call in customerCalls"
                :key="call.id"
                class="p-3 rounded-2xl bg-stone-50 border border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div class="min-w-0">
                  <div class="font-mono font-semibold text-stone-800">
                    {{ partyLabel(call.caller) }} <i class="fa-solid fa-arrow-right text-[10px] text-stone-400 mx-1"></i> {{ partyLabel(call.callee) }}
                  </div>
                  <div class="text-[11px] text-stone-500 mt-0.5">{{ dateTime(call.ended_at) }}, {{ clock(call.duration) }}</div>
                </div>
                <div class="flex items-center gap-2">
                  <BaseBadge :tone="dispositionLook(call.disposition).tone" :icon="dispositionLook(call.disposition).icon">
                    {{ dispositionLook(call.disposition).label }}
                  </BaseBadge>
                  <RouterLink
                    :to="'/app/calls/' + call.id"
                    class="w-9 h-9 shrink-0 rounded-full bg-white border border-stone-200 text-stone-800 hover:bg-accent hover:text-white flex items-center justify-center transition"
                    title="Nghe lại và xem phân tích" aria-label="Nghe lại và xem phân tích"
                  >
                    <i class="fa-solid fa-play text-[10px]"></i>
                  </RouterLink>
                </div>
              </div>
            </div>
            <LoadState v-else-if="callsError || !callsLoaded" :error="callsError" @retry="loadCustomerCalls" />
            <EmptyState
              v-else
              icon="fa-solid fa-phone-slash"
              title="Chưa có lịch sử cuộc gọi"
              description="Các cuộc gọi giữa tổng đài và số này sẽ tự động hiển thị tại đây."
            />
          </BaseCard>
          <!-- Missed-call Callbacks Card -->
          <BaseCard
            v-if="activePanel === 'callbacks'"
            class="!h-auto"
            title="Cuộc gọi nhỡ cần gọi lại"
            :subtitle="callbacksLoaded ? `${pendingCallbacks.length} cuộc gọi nhỡ chưa xử lý` : ''"
            icon="fa-solid fa-phone-volume"
          >
            <template #actions>
              <BaseButton variant="secondary" size="sm" icon="fa-solid fa-rotate" @click="loadCallbacks">
                Làm mới
              </BaseButton>
            </template>

            <div v-if="pendingCallbacks.length" class="workspace-record-list space-y-2 max-h-56 overflow-auto pr-1">
              <div
                v-for="cb in pendingCallbacks"
                :key="cb.call_id"
                class="p-3 rounded-2xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div class="min-w-0">
                  <div class="font-bold text-stone-900">
                    {{ partyLabel(cb.caller) }}
                    <span class="text-[11px] font-sans font-medium text-amber-700 ml-1">{{ dispositionLook(cb.disposition).label }}</span>
                  </div>
                  <div class="text-[11px] text-stone-500 mt-0.5">{{ dateTime(cb.missed_at) }}</div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <BaseButton v-if="hasNumber(cb.caller)" size="sm" icon="fa-solid fa-phone" :loading="sp.pendingTarget === cb.caller" :disabled="callBusy" @click="callNumber(cb.caller)">{{ sp.pendingTarget === cb.caller ? 'Đang kết nối...' : 'Gọi lại' }}</BaseButton>
                  <button
                    type="button"
                    :disabled="completing === cb.call_id"
                    @click="completeCallback(cb.call_id)"
                    title="Đánh dấu đã gọi lại"
                    aria-label="Đánh dấu đã gọi lại" class="w-9 h-9 rounded-full bg-white border border-stone-200 hover:border-accent hover:text-accent-ink text-stone-500 flex items-center justify-center transition"
                  >
                    <i class="fa-solid fa-check text-xs"></i>
                  </button>
                </div>
                <p v-if="sp.dialIssue?.target === cb.caller" role="alert" class="basis-full text-xs text-red-700"><i class="fa-solid fa-circle-exclamation mr-1"></i>{{ sp.dialIssue.message }}</p>
              </div>
            </div>
            <LoadState v-else-if="!callbacksLoaded" :error="callbacksError" :loading="callbacksLoading" @retry="loadCallbacks" />
            <p v-else class="text-xs text-stone-400 italic">Không có cuộc gọi nhỡ nào đang chờ gọi lại.</p>
          </BaseCard>
        </template>
        <LoadState v-else-if="customersLoading || customersFailed" :error="customerError" :loading="customersLoading" @retry="loadCustomers" />
        <EmptyState v-else icon="fa-solid fa-address-card" title="Chưa có hồ sơ khách hàng" description="Thêm khách hàng để bắt đầu chăm sóc và lưu ghi chú." />
      </section>

      <!-- PANE 3: Integrated Native Softphone (4 cols) -->
      <aside ref="phonePane" aria-label="Điều khiển cuộc gọi" class="workspace-phone scroll-mt-20 order-1 xl:order-3 lg:col-span-2 xl:col-span-1 min-w-0 xl:sticky xl:top-5">
        <div class="workspace-phone-card bg-white border border-stone-200/80 rounded-3xl shadow-xs overflow-hidden">
          <!-- Softphone Header -->
          <div class="shrink-0 px-4 py-3.5 border-b border-stone-100 flex gap-2 items-center justify-between">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="shrink-0 w-9 h-9 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center text-sm">
                <i class="fa-solid fa-headset"></i>
              </span>
              <div class="min-w-0">
                <div class="text-sm font-bold text-stone-900">Điện thoại</div>
                <div class="text-[11px] text-stone-500">{{ sp.isOnline ? `Máy nhánh ${sp.extension}` : 'Chưa có máy nhánh' }}</div>
              </div>
            </div>

            <BaseBadge
              :tone="sp.isOnline ? 'success' : sp.regStatus === 'error' ? 'danger' : 'neutral'"
            >
              {{ sp.connectionLabel }}
            </BaseBadge>
          </div>

          <div tabindex="0" aria-label="Cuộn điều khiển điện thoại" class="workspace-phone-body p-4 space-y-3">
            <!-- Cuộc gọi đến: màn hình hẹp thì nổi ở đầu trang để luôn thấy dù đang cuộn ở đâu. -->
            <div
              v-if="sp.incomingCall"
              role="alert"
              class="rounded-2xl bg-accent-soft border border-accent p-4 space-y-3 max-xl:fixed max-xl:z-50 max-xl:top-[4.5rem] max-xl:inset-x-3 max-xl:shadow-xl sm:max-xl:left-auto sm:max-xl:right-5 sm:max-xl:w-80"
            >
              <div class="flex items-center gap-3">
                <span class="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center shrink-0 animate-pulse">
                  <i class="fa-solid fa-phone-volume"></i>
                </span>
                <div class="min-w-0">
                  <div class="text-[11px] font-bold uppercase text-accent-ink">Cuộc gọi đến</div>
                  <div class="text-sm font-extrabold text-stone-900 break-words">
                    {{ callerDisplayName(sp.incomingCall.remoteNumber) }}
                  </div>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <BaseButton size="sm" icon="fa-solid fa-phone" @click="sp.answer()">Nghe máy</BaseButton>
                <BaseButton size="sm" variant="danger" icon="fa-solid fa-phone-slash" @click="sp.hangup()">Từ chối</BaseButton>
              </div>
            </div>

            <!-- Connect Extension Form -->
            <form v-if="!sp.isOnline && !sp.activeCall && !sp.incomingCall" @submit.prevent="onConnectSoftphone" class="space-y-3.5">
              <p v-if="auth.role === 'agent'" class="text-sm text-stone-600">Bấm kết nối để dùng máy nhánh đã gán cho bạn. Bấm Gọi ở hồ sơ khách cũng tự kết nối.</p>
              <BaseInput
                v-else
                v-model="extInput"
                label="Số máy nhánh"
                placeholder="101"
                icon="fa-solid fa-phone"
                :disabled="sp.regStatus === 'connecting' || sp.regStatus === 'reconnecting'"
                required
              />
              <p v-if="sp.openInOtherTab" class="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-2xl px-3.5 py-2.5">
                Điện thoại đang mở ở một tab Kallo khác. Nếu kết nối thêm ở đây, cả hai tab cùng đổ chuông.
              </p>
              <p class="text-[11px] text-stone-500 leading-relaxed">
                <i class="fa-solid fa-shield-halved mr-1"></i>
                Không cần mật khẩu: hệ thống cấp khóa tạm thời cho máy nhánh khi bạn kết nối.
              </p>

              <BaseButton
                type="submit"
                :loading="sp.regStatus === 'connecting' || sp.regStatus === 'reconnecting'"
                icon="fa-solid fa-plug"
                class="w-full"
              >
                Kết nối máy nhánh
              </BaseButton>
              <BaseButton v-if="sp.regStatus === 'connecting' || sp.regStatus === 'reconnecting'" variant="secondary" class="w-full" @click="sp.disconnect()">
                Hủy kết nối
              </BaseButton>
            </form>

            <!-- Connected Dialer & Active Call Controls -->
            <template v-else>
              <p
                v-if="(showKeypad && dialNumber.trim() === '600') || sp.activeCall?.remoteNumber === '600'"
                class="text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-2xl px-3.5 py-2.5"
              >
                <i class="fa-solid fa-headphones mr-1.5"></i>
                Số 600 thử micro bằng cách phát lại giọng nói. Dùng tai nghe để tránh vọng.
              </p>
              <!-- Active Call Box -->
              <div
                v-if="sp.activeCall"
                class="rounded-2xl bg-accent-soft border border-accent-line p-4 space-y-3"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-xs font-semibold text-accent-ink">
                      {{ sp.activeCall.held ? 'Đang giữ máy' : sp.activeCall.state === 'active' ? 'Đang nói chuyện' : sp.activeCall.state === 'connecting' ? 'Đang kết nối...' : 'Đang đổ chuông...' }}
                    </div>
                    <div class="text-base font-extrabold text-stone-900 mt-0.5 break-words">
                      {{ callerDisplayName(sp.activeCall.remoteNumber) }}
                    </div>
                  </div>
                  <span v-if="sp.activeCall.state === 'active'" class="font-mono text-xs font-bold text-stone-800 bg-white border border-stone-200 px-3 py-1 rounded-full shrink-0">
                    {{ sp.formattedTimer }}
                  </span>
                </div>

                <div class="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    @click="sp.toggleMute()"
                    class="py-2.5 rounded-2xl border text-xs font-semibold flex flex-col items-center gap-1 transition"
                    :class="sp.activeCall.muted ? 'bg-accent border-accent text-white' : 'bg-white border-stone-200 text-stone-700 hover:border-accent hover:text-accent-ink'"
                  >
                    <i :class="sp.activeCall.muted ? 'fa-solid fa-microphone-slash' : 'fa-solid fa-microphone'"></i>
                    <span>{{ sp.activeCall.muted ? 'Bật mic' : 'Tắt mic' }}</span>
                  </button>

                  <button
                    type="button"
                    @click="sp.toggleHold()"
                    class="py-2.5 rounded-2xl border text-xs font-semibold flex flex-col items-center gap-1 transition"
                    :class="sp.activeCall.held ? 'bg-accent border-accent text-white' : 'bg-white border-stone-200 text-stone-700 hover:border-accent hover:text-accent-ink'"
                  >
                    <i :class="sp.activeCall.held ? 'fa-solid fa-play' : 'fa-solid fa-pause'"></i>
                    <span>{{ sp.activeCall.held ? 'Tiếp tục' : 'Giữ máy' }}</span>
                  </button>

                  <button
                    type="button"
                    @click="showTransfer = !showTransfer"
                    class="py-2.5 rounded-2xl border text-xs font-semibold flex flex-col items-center gap-1 transition"
                    :class="showTransfer ? 'bg-accent border-accent text-white' : 'bg-white border-stone-200 text-stone-700 hover:border-accent hover:text-accent-ink'"
                  >
                    <i class="fa-solid fa-share"></i>
                    <span>Chuyển</span>
                  </button>
                </div>

                <div v-if="showTransfer" class="flex gap-2">
                  <input
                    v-model="transferTo"
                    type="text"
                    placeholder="Chuyển tới số máy"
                    aria-label="Số máy nhận cuộc gọi chuyển"
                    class="flex-1 min-w-0 rounded-full border border-stone-200 px-3.5 py-2 text-xs text-stone-900 bg-white focus:outline-none focus:border-accent"
                    @keyup.enter="onTransfer"
                  />
                  <BaseButton size="sm" :disabled="!transferTo.trim()" @click="onTransfer">Chuyển</BaseButton>
                </div>

                <button
                  type="button"
                  @click="sp.hangup()"
                  class="w-full py-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition"
                >
                  <i class="fa-solid fa-phone-slash"></i>
                  <span>Kết thúc cuộc gọi</span>
                </button>
              </div>

              <div v-if="!sp.activeCall && !sp.incomingCall && !showKeypad" class="rounded-2xl bg-stone-50 px-4 py-5 text-center space-y-1.5">
                <i class="fa-solid fa-headset text-lg text-stone-400 mb-1"></i>
                <div class="text-sm font-semibold text-stone-800">{{ sp.agentStatus === 'break' ? 'Đang tạm nghỉ' : 'Sẵn sàng nghe gọi' }}</div>
                <p class="text-xs leading-relaxed text-stone-500">Chọn khách hàng để gọi, hoặc mở bàn phím nhập số.</p>
              </div>
              <div class="flex items-center gap-2">
              <BaseButton
                variant="secondary"
                icon="fa-solid fa-keyboard"
                size="sm"
                class="flex-1"
                :aria-expanded="showKeypad"
                aria-controls="workspace-dialpad"
                @click="showKeypad = !showKeypad"
              >
                {{ showKeypad ? 'Ẩn bàn phím' : 'Mở bàn phím' }}
              </BaseButton>
              <BaseButton v-if="!sp.activeCall && !sp.incomingCall" variant="ghost" size="sm" icon="fa-solid fa-right-from-bracket" title="Ngắt kết nối máy nhánh" aria-label="Ngắt kết nối máy nhánh" @click="sp.disconnect()" />
              </div>

              <div v-if="showKeypad" id="workspace-dialpad" class="space-y-3">
              <!-- Chỉ nhập số đích khi chưa gọi; trong cuộc gọi dùng phím DTMF. -->
              <div v-if="!sp.activeCall" class="relative">
                <input
                  v-model="dialNumber"
                  type="text"
                  aria-label="Số điện thoại hoặc máy nhánh cần gọi"
                  placeholder="Nhập số cần gọi..."
                  @keyup.enter="callNumber(dialNumber)"
                  class="w-full bg-stone-50 border border-stone-200 rounded-2xl py-2.5 pl-4 pr-10 text-center font-mono text-lg font-bold text-stone-900 tracking-wider placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:bg-white focus:border-accent"
                />
                <button
                  v-if="dialNumber"
                  type="button"
                  @click="dialNumber = dialNumber.slice(0, -1)"
                  class="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-stone-400 hover:text-accent-ink hover:bg-stone-100 flex items-center justify-center"
                >
                  <i class="fa-solid fa-delete-left text-xs"></i>
                </button>
              </div>

              <!-- Keypad -->
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="k in keypad"
                  :key="k.d"
                  type="button"
                  :disabled="!!sp.activeCall && sp.activeCall.state !== 'active'"
                  @click="pressKey(k.d)"
                  class="min-h-11 py-1.5 rounded-2xl bg-stone-50 border border-stone-100 hover:bg-stone-100 hover:border-stone-200 hover:text-accent-ink transition flex flex-col items-center justify-center active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span class="text-base font-bold leading-none">{{ k.d }}</span>
                  <span v-if="k.s" class="text-[9px] text-stone-400 font-semibold mt-0.5">{{ k.s }}</span>
                </button>
              </div>

              <!-- Dial & Disconnect Row -->
              <div v-if="!sp.activeCall" class="workspace-dial-action flex gap-2">
                <BaseButton icon="fa-solid fa-phone" class="flex-1" :disabled="!dialNumber.trim() || !!sp.incomingCall" @click="callNumber(dialNumber)">
                  Gọi ngay
                </BaseButton>
              </div>
              </div>
            </template>

            <details v-if="!sp.isOnline && !['connecting', 'reconnecting'].includes(sp.regStatus)" class="text-xs rounded-2xl border border-stone-200 p-3">
              <summary class="cursor-pointer list-none flex items-center justify-between font-medium text-stone-700">Kiểm tra đường mạng<i class="fa-solid fa-chevron-down text-[10px] text-stone-400"></i></summary>
              <label class="flex gap-2 items-center mt-3"><input v-model="sp.forceRelay" type="checkbox" />Bắt buộc dùng TURN relay</label>
              <BaseSelect v-if="sp.forceRelay" v-model="sp.turnTransport" label="Kết nối tới TURN" class="mt-3">
                <option value="auto">Tự chọn đường TURN</option>
                <option value="udp">Chỉ TURN/UDP</option>
                <option value="tcp">Chỉ TURN/TCP</option>
                <option value="tls">Chỉ TURN/TLS</option>
              </BaseSelect>
              <p class="text-stone-500 mt-2">Áp dụng khi kết nối máy nhánh tiếp theo. Cần cấu hình TURN trên máy chủ.</p>
            </details>
            <AudioStatusPanel
              :status="sp.mediaStatus"
              :stats="sp.mediaStats"
              :issue="sp.mediaIssue"
              :message="sp.microphoneMessage"
              :busy="sp.mediaBusy"
              :in-call="!!sp.activeCall || !!sp.incomingCall"
              :active="sp.activeCall?.state === 'active' || sp.activeCall?.state === 'held'"
              @resume="sp.resumeAudio()"
              @retry="sp.retryMicrophone()"
              @check="sp.checkMicrophone()"
            />
            <p v-if="sp.transferStatus" role="status" aria-live="polite" class="text-xs rounded-2xl border border-stone-200 p-3">{{ sp.transferStatus.message }}</p>
            <BaseButton variant="ghost" size="sm" icon="fa-solid fa-file-arrow-down" class="w-full" @click="sp.downloadDiagnostics()">Tải chẩn đoán cuộc gọi</BaseButton>
            <div
              v-if="sp.errorMsg"
              class="text-xs text-red-700 bg-red-50 border border-red-200 rounded-2xl px-3.5 py-2.5 flex items-center gap-2"
            >
              <i class="fa-solid fa-circle-exclamation"></i>
              <span>{{ sp.errorMsg }}</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { apiFetch, errorText } from '../api/client';
import { agentName } from '../composables/useAgentNames';
import { useAuthStore } from '../stores/auth';
import { useNoteDrafts } from '../stores/noteDrafts';
import { useSoftphoneStore } from '../stores/softphone';
import { clock, dateTime } from '../components/ai/labels';
import { dispositionLook, hasNumber, partyLabel } from '../components/ui/disposition';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseBadge from '../components/ui/BaseBadge.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseSelect from '../components/ui/BaseSelect.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import LoadState from '../components/ui/LoadState.vue';
import { useLoad } from '../composables/useLoad';
import { useToast } from '../composables/useToast';
import AudioStatusPanel from '../components/AudioStatusPanel.vue';

interface NoteItem {
  id: string;
  text: string;
  created_by: string;
  created_at: string;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  company: string;
  email: string;
  tier: string;
  notes: NoteItem[];
}

interface CallLog {
  id: string;
  caller: string;
  callee: string;
  disposition: string;
  duration: number;
  ended_at: string;
}

interface CallbackItem {
  call_id: string;
  caller: string;
  callee: string;
  disposition: string;
  missed_at: string;
  status: string;
}

const keypad = [
  { d: '1', s: '' },
  { d: '2', s: 'ABC' },
  { d: '3', s: 'DEF' },
  { d: '4', s: 'GHI' },
  { d: '5', s: 'JKL' },
  { d: '6', s: 'MNO' },
  { d: '7', s: 'PQRS' },
  { d: '8', s: 'TUV' },
  { d: '9', s: 'WXYZ' },
  { d: '*', s: '' },
  { d: '0', s: '+' },
  { d: '#', s: '' },
];

const sp = useSoftphoneStore();
const auth = useAuthStore();
const customers = ref<Customer[]>([]);
const customersLoading = ref(true);
const customersFailed = ref(false);
const customerError = ref('');
const savingCustomer = ref(false);
const savingNote = ref(false);
const confirmDelete = ref('');
const selectedId = ref('');
const search = ref('');
const tierFilter = ref('Tất cả');
const showAddForm = ref(false);
const newCust = reactive({ name: '', phone: '', company: '', tier: 'Mới' });
const drafts = useNoteDrafts();
const customerCalls = ref<CallLog[]>([]);
const callsLoaded = ref(false);
const callsError = ref('');
const pendingCallbacks = ref<CallbackItem[]>([]);

const extInput = ref(sp.extension);
const callBusy = computed(() => !!sp.activeCall || !!sp.incomingCall || !!sp.pendingTarget);
const dialNumber = ref('');
const showTransfer = ref(false);
const transferTo = ref('');
const showKeypad = ref(false);
const phonePane = ref<HTMLElement>();
const activePanel = ref<'notes' | 'history' | 'callbacks'>('notes');
const activityTabs = [
  { id: 'notes', label: 'Ghi chú', icon: 'fa-regular fa-note-sticky' },
  { id: 'history', label: 'Lịch sử gọi', icon: 'fa-solid fa-clock-rotate-left' },
  { id: 'callbacks', label: 'Cần gọi lại', icon: 'fa-solid fa-phone-volume' },
] as const;


watch([() => sp.isOnline, () => sp.activeCall?.id], () => {
  showKeypad.value = false;
  showTransfer.value = false;
});

// Danh bạ lưu số dạng 0xxx; tổng đài có thể báo số gọi đến dạng 84xxx hoặc +84xxx.
const samePhone = (a: string, b: string) => a.replace(/^\+?84(?=\d{9,10}$)/, '0') === b.replace(/^\+?84(?=\d{9,10}$)/, '0');
const findByPhone = (num: string) => customers.value.find((c) => samePhone(c.phone, num));

// Ghi chú lưu mã tài khoản user-x của nhân viên agent-x. Nhân viên thường không xem được danh sách tên.
function noteAuthor(userId: string) {
  if (userId === auth.userId) return 'Bạn';
  if (userId === 'user-admin') return 'Quản trị viên';
  const name = agentName(userId.replace(/^user-/, 'agent-'));
  return name.startsWith('agent-') ? 'Đồng nghiệp' : name;
}

async function loadCustomers() {
  customerError.value = '';
  customersLoading.value = true;
  customersFailed.value = false;
  try {
    await importBrowserCustomers();
    customers.value = (await apiFetch<Customer[]>('/customers')) || [];
    selectedId.value ||= customers.value[0]?.id || '';
  } catch (e) {
    customersFailed.value = true;
    customerError.value = errorText(e);
  } finally {
    customersLoading.value = false;
  }
}

// Bản cũ lưu khách trong trình duyệt: chuyển một lần lên danh bạ chung, bỏ 3 khách mẫu KH01 đến KH03.
// Dữ liệu cũ được đổi tên khóa chứ không xóa.
async function importBrowserCustomers() {
  const KEY = 'kallo_crm_customers';
  const raw = localStorage.getItem(KEY);
  if (!raw) return;
  type Old = Partial<Omit<Customer, 'notes'>> & { notes?: { text: string; at: string }[] };
  let old: Old[] = [];
  try { old = JSON.parse(raw); } catch { /* dữ liệu hỏng: bỏ qua */ }
  for (const c of Array.isArray(old) ? [...old].reverse() : []) {
    if (/^KH0[123]$/.test(c.id || '')) continue;
    try {
      const { id } = await apiFetch<Customer>('/customers', { method: 'POST', body: JSON.stringify({ name: c.name, phone: c.phone, company: c.company, email: c.email, tier: c.tier }) });
      for (const n of [...(c.notes || [])].reverse()) {
        await apiFetch(`/customers/${id}/notes`, { method: 'POST', body: JSON.stringify({ text: `${n.text} (${n.at})` }) });
      }
    } catch (e) {
      // Trùng số hoặc số sai thì bỏ qua khách đó; lỗi khác thì giữ nguyên để lần sau thử lại.
      if (!/^HTTP 4(00|09)/.test((e as Error).message)) throw e;
    }
  }
  localStorage.setItem(`${KEY}_old`, raw);
  localStorage.removeItem(KEY);
}

const filteredCustomers = computed(() => {
  const q = search.value.trim().toLowerCase();
  return customers.value.filter((c) => {
    const matchTier = tierFilter.value === 'Tất cả' || c.tier === tierFilter.value;
    const matchQ =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q);
    return matchTier && matchQ;
  });
});

const selectedCustomer = computed(
  () => customers.value.find((c) => c.id === selectedId.value) || customers.value[0] || null
);


const activeRemoteNumber = computed(
  () => sp.incomingCall?.remoteNumber || sp.activeCall?.remoteNumber || ''
);

const unknownCallerNumber = computed(() => {
  const num = activeRemoteNumber.value;
  if (!num) return '';
  return !hasNumber(num) || customersLoading.value || findByPhone(num) ? '' : num;
});

watch(activeRemoteNumber, (num) => {
  if (!num) return;
  const found = findByPhone(num);
  if (found) selectedId.value = found.id;
});

const noteDraft = computed({
  get: () => drafts.byCustomer[selectedCustomer.value?.id || ''] || '',
  set: (text: string) => { if (selectedCustomer.value) drafts.byCustomer[selectedCustomer.value.id] = text; },
});

function callerDisplayName(num: string) {
  const found = findByPhone(num);
  return found ? `${found.name} (${num})` : num;
}

function initials(name: string) {
  const parts = (name || 'K').trim().split(/\s+/);
  return parts
    .slice(-2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

async function addCustomer() {
  savingCustomer.value = true;
  customerError.value = '';
  try {
    const item = await apiFetch<Customer>('/customers', { method: 'POST', body: JSON.stringify(newCust) });
    customers.value.unshift(item);
    selectedId.value = item.id;
    Object.assign(newCust, { name: '', phone: '', company: '', tier: 'Mới' });
    showAddForm.value = false;
  } catch (e) {
    customerError.value = errorText(e);
  } finally {
    savingCustomer.value = false;
  }
}

async function removeCustomer(id: string) {
  if (confirmDelete.value !== id) {
    confirmDelete.value = id;
    return;
  }
  confirmDelete.value = '';
  customerError.value = '';
  try {
    await apiFetch(`/customers/${id}`, { method: 'DELETE' });
    customers.value = customers.value.filter((c) => c.id !== id);
    delete drafts.byCustomer[id];
    selectedId.value = customers.value[0]?.id || '';
  } catch (e) {
    customerError.value = errorText(e);
  }
}

function prefillNewCustomer(phone: string) {
  newCust.phone = phone;
  showAddForm.value = true;
}

async function addNote() {
  const text = noteDraft.value.trim();
  const customer = selectedCustomer.value;
  if (!text || !customer) return;
  savingNote.value = true;
  customerError.value = '';
  try {
    const note = await apiFetch<NoteItem>(`/customers/${customer.id}/notes`, { method: 'POST', body: JSON.stringify({ text }) });
    customer.notes.unshift(note);
    // Trong lúc chờ lưu có thể đã chuyển khách hoặc gõ tiếp: chỉ xóa đúng nội dung vừa lưu.
    if (drafts.byCustomer[customer.id]?.trim() === text) delete drafts.byCustomer[customer.id];
  } catch (e) {
    customerError.value = errorText(e);
  } finally {
    savingNote.value = false;
  }
}

async function onConnectSoftphone() {
  await sp.connect(extInput.value).catch(() => undefined);
}

async function callNumber(num: string) {
  const target = num.trim();
  if (!target) return;
  dialNumber.value = target;
  // Màn hình hẹp xếp dọc: đưa khung điện thoại vào tầm nhìn để thấy cuộc gọi hoặc thông báo lỗi.
  if (window.innerWidth < 1280) phonePane.value?.scrollIntoView({ behavior: 'smooth' });
  // Đã gõ số máy nhánh nhưng chưa bấm Kết nối thì dùng luôn số đó.
  if (!sp.isOnline && !sp.pendingTarget && extInput.value.trim()) sp.extension = extInput.value.trim();
  await sp.dial(target);
}

async function onTransfer() {
  if (!transferTo.value.trim()) return;
  try { await sp.transfer(transferTo.value); } catch { return; }
  showTransfer.value = false;
  transferTo.value = '';
}

function pressKey(d: string) {
  if (sp.activeCall && sp.activeCall.state === 'active') {
    sp.sendDTMF(d);
  } else {
    dialNumber.value += d;
  }
}


// Cuộc gọi đến và gọi đi của khách đang chọn; tải lại khi đổi khách hoặc khi một cuộc vừa kết thúc.
async function loadCustomerCalls() {
  const phone = selectedCustomer.value?.phone;
  const get = (side: string) => apiFetch<{ items: CallLog[] }>(`/calls?page_size=10&${side}=${encodeURIComponent(phone!)}`)
    .then((r) => r.items || []);
  let rows: CallLog[] = [];
  let failed = '';
  try {
    if (phone) rows = (await Promise.all([get('caller'), get('callee')])).flat();
  } catch (e) {
    failed = errorText(e);
  }
  if (phone !== selectedCustomer.value?.phone) return;
  callsError.value = failed;
  if (failed) return;
  callsLoaded.value = true;
  customerCalls.value = [...new Map(rows.map((c) => [c.id, c])).values()]
    .sort((a, b) => b.ended_at.localeCompare(a.ended_at)).slice(0, 10);
}

const { loading: callbacksLoading, loaded: callbacksLoaded, error: callbacksError, load: loadCallbacks } = useLoad(async () => {
  pendingCallbacks.value = (await apiFetch<CallbackItem[]>('/callbacks?status=pending')) || [];
});

const completing = ref('');
async function completeCallback(callId: string) {
  completing.value = callId;
  try {
    await apiFetch(`/callbacks/${encodeURIComponent(callId)}/complete`, { method: 'POST' });
    await loadCallbacks();
  } catch (e) {
    useToast().show(`Chưa đánh dấu được. ${errorText(e)}`, 'fa-solid fa-triangle-exclamation');
  } finally {
    completing.value = '';
  }
}

watch(() => selectedCustomer.value?.id, () => {
  confirmDelete.value = '';
  // Đổi khách: bỏ ngay danh sách của khách trước để không đọc nhầm.
  customerCalls.value = [];
  callsLoaded.value = false;
  callsError.value = '';
  void loadCustomerCalls();
});
// Tổng đài ghi nhật ký sau khi cuộc gọi kết thúc nên chờ một chút.
watch(() => sp.activeCall?.id, (now, before) => {
  if (before && !now) setTimeout(() => { void loadCustomerCalls(); void loadCallbacks(); }, 2000);
});

onMounted(() => {
  void loadCustomers();
  void loadCallbacks();
});
</script>

<style scoped>
@media (min-width: 1280px) {
  .workspace-page {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    gap: 1rem;
    overflow: hidden;
  }
  .workspace-page > :not([hidden]) ~ :not([hidden]) {
    margin-top: 0;
  }
  .workspace-add-form {
    max-height: 40%;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .workspace-columns {
    flex: 1;
    min-height: 0;
    grid-template-rows: minmax(0, 1fr);
    align-items: stretch;
    overflow: hidden;
  }
  .workspace-directory,
  .workspace-phone {
    position: static;
    height: 100%;
    min-height: 0;
  }
  .workspace-customer-list {
    flex: 1;
    min-height: 0;
    max-height: none;
  }
  .workspace-details {
    min-height: 0;
    padding-right: 0.375rem;
    overflow-y: auto;
  }
  /* Mỗi cột chỉ có một vùng cuộn; không cuộn lồng danh sách trong hồ sơ. */
  .workspace-record-list {
    max-height: none;
    overflow: visible;
  }
  .workspace-phone-card {
    display: flex;
    flex-direction: column;
    max-height: 100%;
    min-height: 0;
  }
  .workspace-phone-body {
    min-height: 0;
    overflow-y: auto;
  }
  .workspace-customer-list,
  .workspace-details,
  .workspace-phone-body {
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  .workspace-dial-action {
    position: sticky;
    bottom: -1rem;
    z-index: 1;
    padding-block: 0.5rem;
    background: white;
  }
}
</style>
