<template>
  <div class="report-runtime-page" :class="{ 'embedded-report-query': embedded }">
    <div v-if="!embedded" class="report-runtime-hero">
      <div class="report-runtime-brand">
        <div class="report-runtime-icon">
          <el-icon><Document /></el-icon>
        </div>
        <div>
          <h1>{{ currentTemplateName || '报表预览' }}</h1>
          <p>拖拽配置生成的通用报表页面，支持查询、统计、分析与导出</p>
        </div>
      </div>
      <div class="report-runtime-actions">
        <el-button @click="runQuery('DETAIL')">
          <el-icon><Refresh /></el-icon>
          <span>刷新</span>
        </el-button>
        <el-button :loading="exporting" :disabled="!form.templateCode" @click="downloadCsv">
          <el-icon><Download /></el-icon>
          <span>导出报表</span>
        </el-button>
      </div>
    </div>
    <div v-if="showFixedQueryPanel" class="panel query-config-panel" :style="querySectionStyle()">
      <div v-if="!embedded" class="panel-title">
        <el-icon><Filter /></el-icon>
        <span>查询条件</span>
      </div>
      <el-form label-position="top">
        <div v-if="!fixedTemplateCode" class="query-template-row">
          <el-form-item label="报表模板">
          <el-select v-model="form.templateCode" placeholder="请选择报表" filterable @change="loadSchema">
            <el-option v-for="item in templates" :key="item.templateCode" :label="item.templateName" :value="item.templateCode" />
          </el-select>
          </el-form-item>
        </div>
        <div v-if="filters.length" class="query-filter-grid">
          <el-form-item
            v-for="filter in filters"
            :key="filter.filterCode"
            :label="filter.filterLabel"
            :style="filterRuntimeStyle(filter)"
          >
            <el-date-picker
              v-if="filter.componentType === 'DATE'"
              v-model="form.params[filter.filterCode]"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              @change="onQueryParamChange(filter)"
            />
            <el-date-picker
              v-else-if="filter.componentType === 'DATE_RANGE'"
              v-model="form.params[filter.filterCode]"
              class="query-date-range-picker"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              @change="onQueryParamChange(filter)"
            />
            <el-select
              v-else-if="filter.componentType === 'SELECT'"
              v-model="form.params[filter.filterCode]"
              :multiple="isMultipleFilter(filter)"
              filterable
              clearable
              :placeholder="filter.filterLabel"
              @change="onQueryParamChange(filter)"
            >
              <el-option v-for="option in filterOptions(filter)" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <el-tree-select
              v-else-if="filter.componentType === 'TREE_SELECT'"
              v-model="form.params[filter.filterCode]"
              :data="filterTreeOptions(filter)"
              :props="treeSelectProps"
              :multiple="isMultipleFilter(filter)"
              filterable
              clearable
              check-strictly
              node-key="value"
              :render-after-expand="false"
              :placeholder="filter.filterLabel"
              @change="onQueryParamChange(filter)"
            />
            <el-checkbox-group
              v-else-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'BUTTON'"
              v-model="form.params[filter.filterCode]"
              @change="onQueryParamChange(filter)"
            >
              <el-checkbox-button
                v-for="dimension in dimensionSelectorOptions(filter)"
                :key="dimension.value"
                :value="dimension.value"
              >
                {{ dimension.label }}
              </el-checkbox-button>
            </el-checkbox-group>
            <el-checkbox-group
              v-else-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'CHECKBOX'"
              v-model="form.params[filter.filterCode]"
              @change="onQueryParamChange(filter)"
            >
              <el-checkbox
                v-for="dimension in dimensionSelectorOptions(filter)"
                :key="dimension.value"
                :value="dimension.value"
              >
                {{ dimension.label }}
              </el-checkbox>
            </el-checkbox-group>
            <el-select
              v-else-if="filter.componentType === 'DIMENSION_SELECTOR'"
              v-model="form.params[filter.filterCode]"
              multiple
              filterable
              clearable
              :placeholder="filter.filterLabel"
              @change="onQueryParamChange(filter)"
            >
              <el-option v-for="dimension in dimensionSelectorOptions(filter)" :key="dimension.value" :label="dimension.label" :value="dimension.value" />
            </el-select>
            <el-input v-else v-model="form.params[filter.filterCode]" :placeholder="filter.filterLabel" clearable @change="onQueryParamChange(filter)" />
          </el-form-item>
        </div>
        <div v-else class="query-filter-grid">
          <el-form-item label="日期范围" :style="{ gridColumn: 'span 6' }">
            <el-date-picker
              v-model="form.dateRange"
              class="query-date-range-picker"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
            />
          </el-form-item>
        </div>
        <div v-if="showQueryActionRow" class="query-action-row">
            <el-button type="primary" @click="runQuery('DETAIL')">
              <el-icon><Search /></el-icon>
              <span>查询</span>
            </el-button>
            <el-button :loading="exporting" :disabled="!form.templateCode" @click="downloadCsv">
              <el-icon><Download /></el-icon>
              <span>导出CSV</span>
            </el-button>
        </div>
      </el-form>
    </div>
    <div class="panel result-panel" :style="resultSectionStyle()">
      <div v-if="!layoutComponents.length || resultView !== 'LAYOUT'" class="panel-title">
        <el-icon><Grid /></el-icon>
        <span>查询结果</span>
      </div>
      <div v-if="layoutComponents.length && resultView === 'LAYOUT'" v-loading="loading" class="runtime-grid" :style="runtimeGridStyle()">
        <div
          v-for="component in layoutComponents"
          :key="component.id"
          class="runtime-widget"
          :class="[
            `runtime-widget-${component.type}`,
            { 'runtime-widget--query-control': isQueryControlComponent(component) }
          ]"
          :style="runtimeComponentStyle(component)"
        >
          <div v-if="component.type !== 'BUTTON' && !isQueryControlComponent(component) && (component.type !== 'PANEL' || component.showHeader !== false)" class="runtime-widget-head">
            <span>{{ component.title || componentName(component.type) }}</span>
          </div>
          <div v-if="component.type === 'TEXT'" class="runtime-text">
            {{ component.text || component.title || '说明文本' }}
          </div>
          <div v-else-if="isQueryControlComponent(component)" class="runtime-query-control">
            <component :is="'div'" v-if="queryControlFilter(component)" class="query-filter-field" :style="{ gridColumn: 'span 12' }">
              <label class="query-filter-label">{{ queryControlFilter(component).filterLabel }}</label>
              <el-date-picker v-if="queryControlFilter(component).componentType === 'DATE'" v-model="form.params[queryControlFilter(component).filterCode]" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" @change="onQueryParamChange(queryControlFilter(component))" />
              <el-date-picker v-else-if="queryControlFilter(component).componentType === 'DATE_RANGE'" v-model="form.params[queryControlFilter(component).filterCode]" class="query-date-range-picker" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @change="onQueryParamChange(queryControlFilter(component))" />
              <el-select v-else-if="queryControlFilter(component).componentType === 'SELECT'" v-model="form.params[queryControlFilter(component).filterCode]" :multiple="isMultipleFilter(queryControlFilter(component))" filterable clearable :placeholder="queryControlFilter(component).filterLabel" @change="onQueryParamChange(queryControlFilter(component))">
                <el-option v-for="option in filterOptions(queryControlFilter(component))" :key="option.value" :label="option.label" :value="option.value" />
              </el-select>
              <el-tree-select v-else-if="queryControlFilter(component).componentType === 'TREE_SELECT'" v-model="form.params[queryControlFilter(component).filterCode]" :data="filterTreeOptions(queryControlFilter(component))" :props="treeSelectProps" :multiple="isMultipleFilter(queryControlFilter(component))" filterable clearable check-strictly node-key="value" :render-after-expand="false" :placeholder="queryControlFilter(component).filterLabel" @change="onQueryParamChange(queryControlFilter(component))" />
              <el-checkbox-group v-else-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(component)) === 'BUTTON'" v-model="form.params[queryControlFilter(component).filterCode]" @change="onQueryParamChange(queryControlFilter(component))">
                <el-checkbox-button v-for="dimension in dimensionSelectorOptions(queryControlFilter(component))" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox-button>
              </el-checkbox-group>
              <el-checkbox-group v-else-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(component)) === 'CHECKBOX'" v-model="form.params[queryControlFilter(component).filterCode]" @change="onQueryParamChange(queryControlFilter(component))">
                <el-checkbox v-for="dimension in dimensionSelectorOptions(queryControlFilter(component))" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox>
              </el-checkbox-group>
              <el-select v-else-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR'" v-model="form.params[queryControlFilter(component).filterCode]" multiple filterable clearable :placeholder="queryControlFilter(component).filterLabel" @change="onQueryParamChange(queryControlFilter(component))">
                <el-option v-for="dimension in dimensionSelectorOptions(queryControlFilter(component))" :key="dimension.value" :label="dimension.label" :value="dimension.value" />
              </el-select>
              <el-input v-else v-model="form.params[queryControlFilter(component).filterCode]" :placeholder="queryControlFilter(component).filterLabel" clearable @change="onQueryParamChange(queryControlFilter(component))" />
            </component>
            <div v-else class="runtime-text">未绑定查询字段</div>
          </div>
          <div v-else-if="component.type === 'QUERY_FILTERS'" class="runtime-query-filters">
            <el-form label-position="top">
              <div v-if="filters.length" class="query-filter-grid">
                <template v-for="filter in filters" :key="filter.filterCode">
                  <component :is="'div'" class="query-filter-field" :style="filterRuntimeStyle(filter)">
                    <label class="query-filter-label">{{ filter.filterLabel }}</label>
                    <el-date-picker v-if="filter.componentType === 'DATE'" v-model="form.params[filter.filterCode]" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" @change="onQueryParamChange(filter)" />
                    <el-date-picker v-else-if="filter.componentType === 'DATE_RANGE'" v-model="form.params[filter.filterCode]" class="query-date-range-picker" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @change="onQueryParamChange(filter)" />
                    <el-select v-else-if="filter.componentType === 'SELECT'" v-model="form.params[filter.filterCode]" :multiple="isMultipleFilter(filter)" filterable clearable :placeholder="filter.filterLabel" @change="onQueryParamChange(filter)">
                      <el-option v-for="option in filterOptions(filter)" :key="option.value" :label="option.label" :value="option.value" />
                    </el-select>
                    <el-tree-select v-else-if="filter.componentType === 'TREE_SELECT'" v-model="form.params[filter.filterCode]" :data="filterTreeOptions(filter)" :props="treeSelectProps" :multiple="isMultipleFilter(filter)" filterable clearable check-strictly node-key="value" :render-after-expand="false" :placeholder="filter.filterLabel" @change="onQueryParamChange(filter)" />
                    <el-checkbox-group v-else-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'BUTTON'" v-model="form.params[filter.filterCode]" @change="onQueryParamChange(filter)">
                      <el-checkbox-button v-for="dimension in dimensionSelectorOptions(filter)" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox-button>
                    </el-checkbox-group>
                    <el-checkbox-group v-else-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'CHECKBOX'" v-model="form.params[filter.filterCode]" @change="onQueryParamChange(filter)">
                      <el-checkbox v-for="dimension in dimensionSelectorOptions(filter)" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox>
                    </el-checkbox-group>
                    <el-select v-else-if="filter.componentType === 'DIMENSION_SELECTOR'" v-model="form.params[filter.filterCode]" multiple filterable clearable :placeholder="filter.filterLabel" @change="onQueryParamChange(filter)">
                      <el-option v-for="dimension in dimensionSelectorOptions(filter)" :key="dimension.value" :label="dimension.label" :value="dimension.value" />
                    </el-select>
                    <el-input v-else v-model="form.params[filter.filterCode]" :placeholder="filter.filterLabel" clearable @change="onQueryParamChange(filter)" />
                  </component>
                </template>
              </div>
              <div v-else class="runtime-text">当前报表未配置查询条件</div>
            </el-form>
          </div>
          <div v-else-if="component.type === 'METRIC_CARD'" class="runtime-metric">
            <div class="runtime-metric-main">
              <div class="runtime-metric-icon">
                <el-icon><component :is="componentIcon(component)" /></el-icon>
              </div>
              <div>
                <strong>{{ runtimeMetricValue(component) }}</strong>
                <span>{{ runtimeMetricLabel(component) }}</span>
              </div>
            </div>
          </div>
          <div
            v-else-if="component.type === 'PANEL'"
            class="runtime-panel-workspace"
            :class="[
              `runtime-panel-workspace--${component.panelStyle || 'plain'}`,
              { 'runtime-panel-workspace--query-form': isQueryFormPanel(component) }
            ]"
            :style="panelWorkspaceStyle(component)"
          >
            <div class="runtime-panel-grid" :style="panelGridStyle(component)">
              <div v-if="!panelChildren(component).length" class="runtime-panel-empty">暂无组件</div>
              <div
                v-for="child in panelChildren(component)"
                :key="child.id"
                class="runtime-panel-child"
                :class="{
                  'runtime-panel-child--button': child.type === 'BUTTON',
                  'runtime-panel-child--query-control': isQueryControlComponent(child),
                  'runtime-panel-child--query-form-item': isQueryFormPanel(component) && isQueryControlComponent(child),
                  'runtime-panel-child--query-form-action': isQueryFormPanel(component) && child.type === 'BUTTON'
                }"
                :style="panelChildStyle(child, component)"
              >
                <div v-if="child.type !== 'BUTTON' && !isQueryControlComponent(child)" class="runtime-widget-head runtime-panel-child-head">
                  <span>{{ child.title || componentName(child.type) }}</span>
                </div>
                <div v-if="child.type === 'TEXT'" class="runtime-text">{{ child.text || child.title || '说明文本' }}</div>
                <div v-else-if="isQueryControlComponent(child)" class="runtime-query-control">
                  <component :is="'div'" v-if="queryControlFilter(child)" class="query-filter-field" :style="{ gridColumn: 'span 12' }">
                    <label class="query-filter-label">{{ queryControlFilter(child).filterLabel }}</label>
                    <el-date-picker v-if="queryControlFilter(child).componentType === 'DATE'" v-model="form.params[queryControlFilter(child).filterCode]" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" @change="onQueryParamChange(queryControlFilter(child))" />
                    <el-date-picker v-else-if="queryControlFilter(child).componentType === 'DATE_RANGE'" v-model="form.params[queryControlFilter(child).filterCode]" class="query-date-range-picker" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @change="onQueryParamChange(queryControlFilter(child))" />
                    <el-select v-else-if="queryControlFilter(child).componentType === 'SELECT'" v-model="form.params[queryControlFilter(child).filterCode]" :multiple="isMultipleFilter(queryControlFilter(child))" filterable clearable :placeholder="queryControlFilter(child).filterLabel" @change="onQueryParamChange(queryControlFilter(child))">
                      <el-option v-for="option in filterOptions(queryControlFilter(child))" :key="option.value" :label="option.label" :value="option.value" />
                    </el-select>
                    <el-tree-select v-else-if="queryControlFilter(child).componentType === 'TREE_SELECT'" v-model="form.params[queryControlFilter(child).filterCode]" :data="filterTreeOptions(queryControlFilter(child))" :props="treeSelectProps" :multiple="isMultipleFilter(queryControlFilter(child))" filterable clearable check-strictly node-key="value" :render-after-expand="false" :placeholder="queryControlFilter(child).filterLabel" @change="onQueryParamChange(queryControlFilter(child))" />
                    <el-checkbox-group v-else-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(child)) === 'BUTTON'" v-model="form.params[queryControlFilter(child).filterCode]" @change="onQueryParamChange(queryControlFilter(child))">
                      <el-checkbox-button v-for="dimension in dimensionSelectorOptions(queryControlFilter(child))" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox-button>
                    </el-checkbox-group>
                    <el-checkbox-group v-else-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(child)) === 'CHECKBOX'" v-model="form.params[queryControlFilter(child).filterCode]" @change="onQueryParamChange(queryControlFilter(child))">
                      <el-checkbox v-for="dimension in dimensionSelectorOptions(queryControlFilter(child))" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox>
                    </el-checkbox-group>
                    <el-select v-else-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR'" v-model="form.params[queryControlFilter(child).filterCode]" multiple filterable clearable :placeholder="queryControlFilter(child).filterLabel" @change="onQueryParamChange(queryControlFilter(child))">
                      <el-option v-for="dimension in dimensionSelectorOptions(queryControlFilter(child))" :key="dimension.value" :label="dimension.label" :value="dimension.value" />
                    </el-select>
                    <el-input v-else v-model="form.params[queryControlFilter(child).filterCode]" :placeholder="queryControlFilter(child).filterLabel" clearable @change="onQueryParamChange(queryControlFilter(child))" />
                  </component>
                  <div v-else class="runtime-text">未绑定查询字段</div>
                </div>
                <div v-else-if="child.type === 'QUERY_FILTERS'" class="runtime-query-filters">
                  <el-form label-position="top">
                    <div v-if="filters.length" class="query-filter-grid">
                      <template v-for="filter in filters" :key="filter.filterCode">
                        <component :is="'div'" class="query-filter-field" :style="filterRuntimeStyle(filter)">
                          <label class="query-filter-label">{{ filter.filterLabel }}</label>
                          <el-date-picker v-if="filter.componentType === 'DATE'" v-model="form.params[filter.filterCode]" type="date" value-format="YYYY-MM-DD" placeholder="选择日期" @change="onQueryParamChange(filter)" />
                          <el-date-picker v-else-if="filter.componentType === 'DATE_RANGE'" v-model="form.params[filter.filterCode]" class="query-date-range-picker" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @change="onQueryParamChange(filter)" />
                          <el-select v-else-if="filter.componentType === 'SELECT'" v-model="form.params[filter.filterCode]" :multiple="isMultipleFilter(filter)" filterable clearable :placeholder="filter.filterLabel" @change="onQueryParamChange(filter)">
                            <el-option v-for="option in filterOptions(filter)" :key="option.value" :label="option.label" :value="option.value" />
                          </el-select>
                          <el-tree-select v-else-if="filter.componentType === 'TREE_SELECT'" v-model="form.params[filter.filterCode]" :data="filterTreeOptions(filter)" :props="treeSelectProps" :multiple="isMultipleFilter(filter)" filterable clearable check-strictly node-key="value" :render-after-expand="false" :placeholder="filter.filterLabel" @change="onQueryParamChange(filter)" />
                          <el-checkbox-group v-else-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'BUTTON'" v-model="form.params[filter.filterCode]" @change="onQueryParamChange(filter)">
                            <el-checkbox-button v-for="dimension in dimensionSelectorOptions(filter)" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox-button>
                          </el-checkbox-group>
                          <el-checkbox-group v-else-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'CHECKBOX'" v-model="form.params[filter.filterCode]" @change="onQueryParamChange(filter)">
                            <el-checkbox v-for="dimension in dimensionSelectorOptions(filter)" :key="dimension.value" :value="dimension.value">{{ dimension.label }}</el-checkbox>
                          </el-checkbox-group>
                          <el-select v-else-if="filter.componentType === 'DIMENSION_SELECTOR'" v-model="form.params[filter.filterCode]" multiple filterable clearable :placeholder="filter.filterLabel" @change="onQueryParamChange(filter)">
                            <el-option v-for="dimension in dimensionSelectorOptions(filter)" :key="dimension.value" :label="dimension.label" :value="dimension.value" />
                          </el-select>
                          <el-input v-else v-model="form.params[filter.filterCode]" :placeholder="filter.filterLabel" clearable @change="onQueryParamChange(filter)" />
                        </component>
                      </template>
                    </div>
                    <div v-else class="runtime-text">当前报表未配置查询条件</div>
                  </el-form>
                </div>
                <div v-else-if="child.type === 'METRIC_CARD'" class="runtime-metric">
                  <div class="runtime-metric-main">
                    <div class="runtime-metric-icon">
                      <el-icon><component :is="componentIcon(child)" /></el-icon>
                    </div>
                    <div>
                      <strong>{{ runtimeMetricValue(child) }}</strong>
                      <span>{{ runtimeMetricLabel(child) }}</span>
                    </div>
                  </div>
                </div>
                <div v-else-if="child.type === 'BUTTON'" class="runtime-button-wrap" :style="{ justifyContent: buttonAlign(child.align) }">
                  <el-button :type="child.buttonType || 'primary'" :size="child.buttonSize || 'default'" :loading="loading && child.actionCode === 'QUERY'" @click="handleRuntimeButtonAction(child)">
                    <el-icon v-if="child.iconName"><component :is="componentIcon(child)" /></el-icon>
                    <span>{{ child.text || child.title || '查询' }}</span>
                  </el-button>
                </div>
                <div v-else-if="child.type === 'DIMENSION_SELECTOR'" class="runtime-dimension-selector">
                  <el-checkbox-group
                    v-if="dimensionSelectorComponentStyle(child) === 'BUTTON'"
                    :model-value="selectorDimensionCodes(child)"
                    @change="value => changeAnalysisDimension(child, value)"
                  >
                    <el-checkbox-button
                      v-for="dimension in dimensionSelectorComponentOptions(child)"
                      :key="dimension.dimensionCode"
                      :value="dimension.dimensionCode"
                    >
                      {{ dimension.dimensionLabel }}
                    </el-checkbox-button>
                  </el-checkbox-group>
                  <el-checkbox-group
                    v-else-if="dimensionSelectorComponentStyle(child) === 'CHECKBOX'"
                    :model-value="selectorDimensionCodes(child)"
                    @change="value => changeAnalysisDimension(child, value)"
                  >
                    <el-checkbox
                      v-for="dimension in dimensionSelectorComponentOptions(child)"
                      :key="dimension.dimensionCode"
                      :value="dimension.dimensionCode"
                    >
                      {{ dimension.dimensionLabel }}
                    </el-checkbox>
                  </el-checkbox-group>
                  <el-select
                    v-else
                    :model-value="selectorDimensionCodes(child)"
                    multiple
                    placeholder="选择分析维度"
                    @change="value => changeAnalysisDimension(child, value)"
                  >
                    <el-option
                      v-for="dimension in dimensionSelectorComponentOptions(child)"
                      :key="dimension.dimensionCode"
                      :label="dimension.dimensionLabel"
                      :value="dimension.dimensionCode"
                    />
                  </el-select>
                </div>
                <template v-else-if="child.type === 'TABLE'">
                  <div class="table-view-actions">
                    <el-button link type="primary" @click="exportRuntimeTable(child)">
                      <el-icon><Download /></el-icon>
                      <span>导出数据</span>
                    </el-button>
                    <el-button link type="primary" @click="openRuntimeColumnSettings(child)">
                      <el-icon><Setting /></el-icon>
                      <span>列设置</span>
                    </el-button>
                  </div>
                  <div class="runtime-table-scroll runtime-detail-table-scroll" :style="runtimeTableScrollStyle(child)">
                    <el-table :data="runtimeTableRows(child)" border size="small" :height="runtimeTableHeight(child)" class="wide-data-table" :fit="false" empty-text="暂无数据">
                      <el-table-column v-for="column in runtimeVisibleTableColumns(child)" :key="column.fieldName" :prop="column.fieldName" :label="column.columnLabel || runtimeFieldLabel(column.fieldName)" :width="column.width || 140" :align="column.align || 'left'">
                        <template #default="{ row }">
                          {{ formatDisplayValue(row[column.fieldName], column.formatPattern) }}
                        </template>
                      </el-table-column>
                    </el-table>
                  </div>
                  <el-pagination
                    class="runtime-pagination"
                    background
                    layout="total, sizes, prev, pager, next, jumper"
                    :total="runtimeTableTotal(child)"
                    :current-page="runtimeTablePageNum(child)"
                    :page-size="runtimeTablePageSize(child)"
                    :page-sizes="[5, 10, 20, 50, 100, 200]"
                    @current-change="page => changePage(child, page)"
                    @size-change="size => changePageSize(child, size)"
                  />
                </template>
                <template v-else-if="child.type === 'ANALYSIS_TABLE'">
                  <div class="table-view-actions">
                    <el-button link type="primary" @click="exportRuntimeAnalysis(child)">
                      <el-icon><Download /></el-icon>
                      <span>导出数据</span>
                    </el-button>
                    <el-button link type="primary" @click="openRuntimeColumnSettings(child)">
                      <el-icon><Setting /></el-icon>
                      <span>列设置</span>
                    </el-button>
                  </div>
                  <div class="runtime-table-scroll runtime-analysis-table-scroll" :style="runtimeTableScrollStyle(child)">
                    <el-table
                      v-loading="analysisLoading(child)"
                      :data="analysisRows(child)"
                      border
                      size="small"
                      :height="runtimeTableHeight(child)"
                      class="wide-data-table"
                      :fit="false"
                      empty-text="暂无分析数据"
                      @sort-change="changeAnalysisSort(child, $event)"
                      @header-dragend="(newWidth, oldWidth, column) => onRuntimeAnalysisColumnResize(child, column, newWidth)"
                    >
                      <el-table-column
                        v-for="field in runtimeVisibleAnalysisFields(child)"
                        :key="field.fieldName"
                        :prop="field.fieldName"
                        :label="field.fieldLabel || field.fieldName"
                        :width="analysisColumnWidth(child, field)"
                        :sortable="analysisSortable(field) ? 'custom' : false"
                      >
                        <template #default="{ row }">
                          <el-button
                            v-if="canDrillAnalysisCell(child, field, row)"
                            type="primary"
                            link
                            class="analysis-drill-link"
                            @click="openAnalysisDrillDetail(child, row, field)"
                          >
                            {{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}
                          </el-button>
                          <span v-else>{{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}</span>
                        </template>
                      </el-table-column>
                    </el-table>
                  </div>
                  <el-pagination
                    class="runtime-pagination"
                    background
                    layout="total, sizes, prev, pager, next, jumper"
                    :total="analysisTotal(child)"
                    :current-page="analysisPageNum(child)"
                    :page-size="analysisPageSize(child)"
                    :page-sizes="[5, 10, 20, 50, 100, 200]"
                    @current-change="page => changeAnalysisPage(child, page)"
                    @size-change="size => changeAnalysisPageSize(child, size)"
                  />
                </template>
                <div v-else-if="isChart(child)" class="runtime-chart-wrap" :style="chartCanvasStyle(child)">
                  <div v-if="hasChartData(runtimeChartRows(child))" :ref="setChartRef(child.id)" class="runtime-chart-canvas" :style="chartCanvasStyle(child)"></div>
                  <el-empty v-else description="暂无图表数据" />
                </div>
                <div v-else class="runtime-text">{{ componentName(child.type) }}</div>
              </div>
            </div>
          </div>
          <div v-else-if="component.type === 'BUTTON'" class="runtime-button-wrap" :style="{ justifyContent: buttonAlign(component.align) }">
            <el-button
              :type="component.buttonType || 'primary'"
              :size="component.buttonSize || 'default'"
              :loading="loading && component.actionCode === 'QUERY'"
              @click="handleRuntimeButtonAction(component)"
            >
              <el-icon v-if="component.iconName"><component :is="componentIcon(component)" /></el-icon>
              <span>{{ component.text || component.title || '查询' }}</span>
            </el-button>
          </div>
          <template v-else-if="component.type === 'TABLE'">
            <div class="table-view-actions">
              <el-button link type="primary" @click="exportRuntimeTable(component)">
                <el-icon><Download /></el-icon>
                <span>导出数据</span>
              </el-button>
              <el-button link type="primary" @click="openRuntimeColumnSettings(component)">
                <el-icon><Setting /></el-icon>
                <span>列设置</span>
              </el-button>
            </div>
            <div class="runtime-table-scroll runtime-detail-table-scroll" :style="runtimeTableScrollStyle(component)">
              <el-table
                :data="runtimeTableRows(component)"
                border
                size="small"
                :height="runtimeTableHeight(component)"
                class="wide-data-table"
                :fit="false"
                empty-text="暂无数据"
                @header-dragend="(newWidth, oldWidth, column) => onRuntimeTableColumnResize(component, column, newWidth)"
              >
                <el-table-column
                  v-for="column in runtimeVisibleTableColumns(component)"
                  :key="column.fieldName"
                  :prop="column.fieldName"
                  :label="column.columnLabel || runtimeFieldLabel(column.fieldName)"
                  :width="column.width || 140"
                  :align="column.align || 'left'"
                >
                  <template #default="{ row }">
                    {{ formatDisplayValue(row[column.fieldName], column.formatPattern) }}
                  </template>
                </el-table-column>
              </el-table>
            </div>
            <el-pagination
              class="runtime-pagination"
              background
              layout="total, sizes, prev, pager, next, jumper"
              :total="runtimeTableTotal(component)"
              :current-page="runtimeTablePageNum(component)"
              :page-size="runtimeTablePageSize(component)"
              :page-sizes="[5, 10, 20, 50, 100, 200]"
              @current-change="page => changePage(component, page)"
              @size-change="size => changePageSize(component, size)"
            />
          </template>
          <div v-else-if="isChart(component)" class="runtime-chart-wrap" :style="chartCanvasStyle(component)">
            <div v-if="hasChartData(runtimeChartRows(component))" :ref="setChartRef(component.id)" class="runtime-chart-canvas" :style="chartCanvasStyle(component)"></div>
            <el-empty v-else description="暂无图表数据" />
          </div>
          <div v-else-if="component.type === 'DIMENSION_SELECTOR'" class="runtime-dimension-selector">
            <el-checkbox-group
              v-if="dimensionSelectorComponentStyle(component) === 'BUTTON'"
              :model-value="selectorDimensionCodes(component)"
              @change="value => changeAnalysisDimension(component, value)"
            >
              <el-checkbox-button
                v-for="dimension in dimensionSelectorComponentOptions(component)"
                :key="dimension.dimensionCode"
                :value="dimension.dimensionCode"
              >
                {{ dimension.dimensionLabel }}
              </el-checkbox-button>
            </el-checkbox-group>
            <el-checkbox-group
              v-else-if="dimensionSelectorComponentStyle(component) === 'CHECKBOX'"
              :model-value="selectorDimensionCodes(component)"
              @change="value => changeAnalysisDimension(component, value)"
            >
              <el-checkbox
                v-for="dimension in dimensionSelectorComponentOptions(component)"
                :key="dimension.dimensionCode"
                :value="dimension.dimensionCode"
              >
                {{ dimension.dimensionLabel }}
              </el-checkbox>
            </el-checkbox-group>
            <el-select
              v-else
              :model-value="selectorDimensionCodes(component)"
              multiple
              placeholder="选择分析维度"
              @change="value => changeAnalysisDimension(component, value)"
            >
              <el-option
                v-for="dimension in dimensionSelectorComponentOptions(component)"
                :key="dimension.dimensionCode"
                :label="dimension.dimensionLabel"
                :value="dimension.dimensionCode"
              />
            </el-select>
          </div>
          <div v-else-if="component.type === 'ANALYSIS_TABLE'" class="runtime-table-scroll">
            <div class="table-view-actions">
              <el-button link type="primary" @click="exportRuntimeAnalysis(component)">
                <el-icon><Download /></el-icon>
                <span>导出数据</span>
              </el-button>
              <el-button link type="primary" @click="openRuntimeColumnSettings(component)">
                <el-icon><Setting /></el-icon>
                <span>列设置</span>
              </el-button>
            </div>
            <el-table
              v-loading="analysisLoading(component)"
              :data="analysisRows(component)"
              border
              size="small"
              :height="runtimeTableHeight(component)"
              class="wide-data-table"
              :fit="false"
              empty-text="暂无分析数据"
              @sort-change="changeAnalysisSort(component, $event)"
              @header-dragend="(newWidth, oldWidth, column) => onRuntimeAnalysisColumnResize(component, column, newWidth)"
            >
              <el-table-column
                v-for="field in runtimeVisibleAnalysisFields(component)"
                :key="field.fieldName"
                :prop="field.fieldName"
                :label="field.fieldLabel || field.fieldName"
                :width="analysisColumnWidth(component, field)"
                :sortable="analysisSortable(field) ? 'custom' : false"
              >
                <template #default="{ row }">
                  <el-button
                    v-if="canDrillAnalysisCell(component, field, row)"
                    type="primary"
                    link
                    class="analysis-drill-link"
                    @click="openAnalysisDrillDetail(component, row, field)"
                  >
                    {{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}
                  </el-button>
                  <span v-else>{{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}</span>
                </template>
              </el-table-column>
            </el-table>
            <el-pagination
              class="runtime-pagination"
              background
              layout="total, sizes, prev, pager, next, jumper"
              :total="analysisTotal(component)"
              :current-page="analysisPageNum(component)"
              :page-size="analysisPageSize(component)"
              :page-sizes="[5, 10, 20, 50, 100, 200]"
              @current-change="page => changeAnalysisPage(component, page)"
              @size-change="size => changeAnalysisPageSize(component, size)"
            />
          </div>
          <el-empty v-else description="暂无数据" />
        </div>
      </div>
      <div v-else-if="columns.length" class="runtime-table-scroll">
        <div class="table-view-actions">
          <el-button link type="primary" @click="exportRuntimeFallback">
            <el-icon><Download /></el-icon>
            <span>导出数据</span>
          </el-button>
          <el-button link type="primary" @click="openRuntimeFallbackColumnSettings">
            <el-icon><Setting /></el-icon>
            <span>列设置</span>
          </el-button>
        </div>
        <el-table
          v-loading="loading"
          :data="rows"
          border
          class="wide-data-table"
          :fit="false"
          empty-text="暂无数据"
          @header-dragend="(newWidth, oldWidth, column) => onRuntimeFallbackColumnResize(column, newWidth)"
        >
          <el-table-column v-for="column in runtimeVisibleFallbackColumns()" :key="column.fieldName" :prop="column.fieldName" :label="column.fieldLabel || column.fieldName" :width="runtimeFallbackColumnWidth(column)">
            <template #default="{ row }">
              <span>{{ formatDisplayValue(row[column.fieldName], column.formatPattern) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-pagination
        v-if="columns.length && resultView === 'TABLE' && lastMode === 'DETAIL'"
        class="runtime-pagination"
        background
        layout="total, sizes, prev, pager, next, jumper"
        :total="total"
        :current-page="pagination.pageNum"
        :page-size="pagination.pageSize"
        :page-sizes="[5, 10, 20, 50, 100, 200]"
        @current-change="page => changePage(null, page)"
        @size-change="size => changePageSize(null, size)"
      />
      <el-empty v-if="shouldShowQueryEmpty" description="请选择报表模板并查询" />
    </div>
    <el-dialog
      v-model="analysisDrill.visible"
      :title="analysisDrillTitle"
      width="82%"
      class="analysis-drill-dialog"
      destroy-on-close
    >
      <div class="analysis-drill-path">{{ analysisDrillPathText }}</div>
      <div class="table-view-actions">
        <el-button link type="primary" @click="exportAnalysisDrill">
          <el-icon><Download /></el-icon>
          <span>导出数据</span>
        </el-button>
        <el-button link type="primary" @click="openAnalysisDrillColumnSettings">
          <el-icon><Setting /></el-icon>
          <span>列设置</span>
        </el-button>
      </div>
      <div class="runtime-table-scroll analysis-drill-table-wrap">
        <el-table
          v-loading="analysisDrill.loading"
          :data="analysisDrill.rows"
          border
          size="small"
          max-height="520"
          class="wide-data-table"
          :fit="false"
          empty-text="暂无下钻明细"
          @header-dragend="(newWidth, oldWidth, column) => onAnalysisDrillColumnResize(column, newWidth)"
        >
          <el-table-column
            v-for="field in runtimeVisibleAnalysisDrillFields()"
            :key="field.fieldName"
            :prop="field.fieldName"
            :label="field.fieldLabel || field.fieldName"
            :width="analysisDrillColumnWidth(field)"
            :align="analysisDrillColumnAlign(field)"
          >
            <template #default="{ row }">
              <span>{{ formatDisplayValue(row[field.fieldName], analysisDrillFormatPattern(field, row[field.fieldName])) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-pagination
        class="runtime-pagination"
        background
        layout="total, sizes, prev, pager, next, jumper"
        :total="analysisDrill.total"
        :current-page="analysisDrill.pageNum"
        :page-size="analysisDrill.pageSize"
        :page-sizes="[5, 10, 20, 50, 100, 200]"
        @current-change="changeAnalysisDrillPage"
        @size-change="changeAnalysisDrillPageSize"
      />
    </el-dialog>
    <el-dialog
      v-model="tableColumnDialog.visible"
      :title="tableColumnDialog.title"
      width="720px"
      class="table-column-dialog"
      destroy-on-close
    >
      <div class="table-column-toolbar">
        <span>{{ tableColumnDialog.subtitle }}</span>
        <el-button link type="primary" @click="showAllTableColumns">显示全部</el-button>
      </div>
      <div class="table-column-list">
        <div v-for="(column, index) in tableColumnDialog.columns" :key="column.fieldName || column.columnCode" class="table-column-config-row">
          <el-switch v-model="column.visibleFlag" :active-value="1" :inactive-value="0" />
          <span class="table-column-name">{{ column.columnLabel || column.fieldLabel || column.fieldName }}</span>
          <el-input-number v-model="column.width" :min="80" :max="720" :step="10" controls-position="right" />
          <div class="table-column-actions">
            <el-button link :disabled="index === 0" @click="moveTableColumnSetting(index, -1)">上移</el-button>
            <el-button link :disabled="index === tableColumnDialog.columns.length - 1" @click="moveTableColumnSetting(index, 1)">下移</el-button>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="tableColumnDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="applyTableColumnSettings">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import * as ElementIcons from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import * as echarts from 'echarts/core'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { exportReportCsv, getQueryableTemplateSchema, listDimOptions, listQueryableTemplates, queryAnalysisDrillDetail, queryAnalysisReport, queryReport } from '@/api/report'

echarts.use([BarChart, LineChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

const ALL_OPTION_VALUE = '__REPORT_ALL__'
const RELATIVE_DATE_CODES = [
  'TODAY',
  'YESTERDAY',
  'ONE_WEEK_AGO',
  'ONE_MONTH_AGO',
  'CURRENT_MONTH_START',
  'CURRENT_MONTH_END',
  'PREVIOUS_MONTH_START',
  'PREVIOUS_MONTH_END'
]

export default {
  name: 'ReportQuery',
  components: { ...ElementIcons },
  props: {
    embedded: {
      type: Boolean,
      default: false
    },
    fixedTemplateCode: {
      type: String,
      default: ''
    },
    autoRun: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      form: {
        templateCode: '',
        dateRange: [],
        params: {}
      },
      templates: [],
      filters: [],
      filterLayout: [],
      layoutPaddingTop: 0,
      layoutPaddingBottom: 0,
      filterSectionMarginTop: 0,
      filterSectionMarginBottom: 14,
      resultSectionMarginTop: 0,
      resultSectionMarginBottom: 0,
      queryPanelConfig: {
        showDefaultQueryButton: true
      },
      dimensions: [],
      analysisViews: [],
      analysisState: {},
      schemaFields: [],
      layoutComponents: [],
      rows: [],
      columns: [],
      total: 0,
      tableState: {},
      pagination: {
        pageNum: 1,
        pageSize: 20
      },
      aggregateRows: {},
      summaryRows: {},
      resultView: 'TABLE',
      lastParams: {},
      lastMode: 'DETAIL',
      loading: false,
      exporting: false,
      analysisDrill: {
        visible: false,
        loading: false,
        component: null,
        field: null,
        row: null,
        dimensionCodes: [],
        fields: [],
        rows: [],
        total: 0,
        pageNum: 1,
        pageSize: 20
      },
      tableColumnDialog: {
        visible: false,
        title: '列设置',
        subtitle: '',
        scope: '',
        componentId: '',
        columns: []
      },
      chartRefs: {},
      chartInstances: {},
      dimOptions: {},
      treeSelectProps: { label: 'label', children: 'children' }
    }
  },
  computed: {
    currentTemplateName() {
      const template = this.templates.find(item => item.templateCode === this.form.templateCode)
      return template?.templateName || this.form.templateCode || ''
    },
    shouldShowQueryEmpty() {
      return !(this.layoutComponents.length && this.resultView === 'LAYOUT') && !this.columns.length
    },
    showFixedQueryPanel() {
      return !this.hasConfiguredQueryPanel
    },
    showQueryActionRow() {
      return this.embedded && (this.queryPanelConfig.showDefaultQueryButton !== false || !this.hasCustomQueryButton)
    },
    hasCustomQueryButton() {
      return this.flatComponents(this.layoutComponents).some(component => component.type === 'BUTTON' && component.actionCode === 'QUERY')
    },
    hasConfiguredQueryPanel() {
      return this.flatComponents(this.layoutComponents).some(component => component.type === 'QUERY_FILTERS' || this.isQueryControlComponent(component) || this.isQueryFormPanel(component))
    },
    analysisDrillTitle() {
      const component = this.analysisDrill.component
      const column = this.analysisDrill.field?.fieldLabel || this.analysisDrill.field?.fieldName
      const title = component?.title || this.analysisView(component?.analysisCode)?.analysisName || '分析明细'
      return column ? `${title} - ${column}下钻明细` : title
    },
    analysisDrillPathText() {
      return this.analysisDrillPathItems().join(' / ') || '维度路径'
    }
  },
  mounted() {
    this.loadTemplates()
      .then(() => {
        const templateCode = this.fixedTemplateCode || this.$route.query.templateCode
        if (templateCode) {
          this.form.templateCode = templateCode
          return this.loadSchema().then(() => {
            if (this.autoRun && this.canAutoRun()) {
              return this.runQuery('DETAIL')
            }
            return null
          })
        }
        return null
      })
    window.addEventListener('resize', this.resizeCharts)
  },
  beforeUnmount() {
    window.removeEventListener('resize', this.resizeCharts)
    Object.values(this.chartInstances || {}).forEach(chart => chart.dispose())
  },
  methods: {
    async loadTemplates() {
      if (this.fixedTemplateCode) {
        this.templates = []
        return
      }
      const res = await listQueryableTemplates()
      this.templates = res.data || []
    },
    canAutoRun() {
      return !(this.filters || []).some(filter => {
        const value = this.form.params[filter.filterCode]
        const empty = value === undefined || value === null || value === '' ||
          (Array.isArray(value) && value.length === 0)
        return filter.requiredFlag === 1 && empty
      })
    },
    async loadSchema() {
      this.form.params = {}
      this.filters = []
      this.filterLayout = []
      this.dimensions = []
      this.analysisViews = []
      this.analysisState = {}
      this.schemaFields = []
      this.layoutComponents = []
      this.rows = []
      this.columns = []
      this.total = 0
      this.tableState = {}
      this.pagination = { pageNum: 1, pageSize: 20 }
      this.resetAnalysisDrill()
      this.aggregateRows = {}
      this.summaryRows = {}
      this.chartRefs = {}
      this.dimOptions = {}
      Object.values(this.chartInstances || {}).forEach(chart => chart.dispose())
      this.chartInstances = {}
      if (!this.form.templateCode) {
        return
      }
      const res = await getQueryableTemplateSchema(this.form.templateCode)
      const data = res.data || {}
      this.filters = data.filters || []
      this.dimensions = data.dimensions || []
      this.analysisViews = data.analysisViews || []
      this.schemaFields = data.fields || []
      const layout = this.parseLayoutConfig(data.template?.layoutConfig)
      this.layoutComponents = layout.components
      this.applyAnalysisViewMetricConfig()
      this.initAnalysisState()
      this.syncAnalysisStatePageSizes()
      this.layoutPaddingTop = layout.paddingTop
      this.layoutPaddingBottom = layout.paddingBottom
      this.filterSectionMarginTop = layout.filterMarginTop
      this.filterSectionMarginBottom = layout.filterMarginBottom
      this.resultSectionMarginTop = layout.resultMarginTop
      this.resultSectionMarginBottom = layout.resultMarginBottom
      this.queryPanelConfig = this.normalizeQueryPanelConfig(layout.queryPanel)
      this.flatComponents(this.layoutComponents)
        .filter(component => component.type === 'TABLE')
        .forEach(component => this.ensureTableState(component))
      const table = this.flatComponents(this.layoutComponents).find(component => component.type === 'TABLE')
      this.pagination.pageSize = this.runtimeTablePageSize(table) || this.safeTablePageSize(table?.pageSize || this.pagination.pageSize)
      this.filterLayout = layout.filterLayout
      this.filters = this.applyFilterLayout(data.filters || [], this.filterLayout)
      this.layoutComponents = this.normalizeQueryFormPanels(this.layoutComponents)
      this.initDateFilterDefaults()
      this.normalizeOptionFilterValues()
      this.initDimensionSelectorDefaults()
      await this.loadDimOptionsForFilters()
    },
    async runQuery(mode) {
      const effectiveMode = this.resolveQueryMode(mode)
      if (!this.form.templateCode) {
        ElMessage.warning('请选择报表模板')
        return
      }
      if (!this.validateParams()) {
        return
      }
      if (effectiveMode === 'DETAIL') {
        this.resetDataComponentPages()
        const table = this.flatComponents(this.layoutComponents).find(component => component.type === 'TABLE')
        this.pagination.pageSize = this.safeTablePageSize(table?.pageSize || this.pagination.pageSize)
      }
      this.loading = true
      try {
        if (this.layoutComponents.length && effectiveMode === 'DETAIL') {
          this.resultView = 'LAYOUT'
          await this.runLayoutQuery()
        } else {
          this.resultView = 'TABLE'
          const payload = this.buildQueryPayload(effectiveMode)
          const res = await queryReport(payload)
          this.rows = res.data?.rows || []
          this.columns = res.data?.fields || []
          this.total = res.data?.total ?? this.rows.length
          this.lastParams = payload.params
          this.lastMode = effectiveMode
        }
      } finally {
        this.loading = false
      }
    },
    async runLayoutQuery() {
      const needsDetailRows = this.layoutNeedsDetailRows()
      const basePayload = this.buildQueryPayload(needsDetailRows ? 'DETAIL' : 'AGGREGATE')
      const componentList = this.flatComponents(this.layoutComponents)
      const tableComponents = componentList.filter(component => component.type === 'TABLE')
      const tasks = []
      tableComponents.forEach(component => {
        const state = this.ensureTableState(component)
        tasks.push(queryReport({
          ...basePayload,
          queryMode: 'DETAIL',
          componentId: component.id,
          pageNum: state.pageNum,
          pageSize: state.pageSize
        }).then(res => ({
          tableComponentId: component.id,
          res
        })))
      })
      const chartComponents = componentList.filter(component => this.isChart(component) && this.runtimeDimensionCodes(component).length)
      const metricComponents = componentList.filter(component => component.type === 'METRIC_CARD' && this.normalizeMetricCardItem(component).fieldName)
      const analysisComponents = componentList.filter(component => component.type === 'ANALYSIS_TABLE' && component.analysisCode)
      chartComponents.forEach(component => {
        const dimensionCodes = this.runtimeDimensionCodes(component)
        if (dimensionCodes.length) {
          tasks.push(queryReport({
            ...basePayload,
            queryMode: 'AGGREGATE',
            componentId: component.id,
            dimensionCode: dimensionCodes[0],
            dimensionCodes,
            pageNum: 1,
            pageSize: 200
          }).then(res => ({
            componentId: component.id,
            dimensionCodes,
            rows: res.data?.rows || []
          })))
        }
      })
      metricComponents.forEach(component => {
        tasks.push(queryReport({
          ...basePayload,
          queryMode: 'SUMMARY',
          componentId: component.id,
          pageNum: 1,
          pageSize: undefined
        }).then(res => ({
          summaryComponentId: component.id,
          row: res.data?.rows?.[0] || {}
        })))
      })
      analysisComponents.forEach(component => {
        tasks.push(this.queryAnalysisComponent(component).then(result => ({
          analysisComponentId: component.id,
          result
        })))
      })
      const results = await Promise.all(tasks)
      this.rows = []
      this.columns = []
      this.total = 0
      const aggregateRows = {}
      const summaryRows = {}
      results.forEach(result => {
        if (result?.tableComponentId) {
          this.setTableStateFromResponse(result.tableComponentId, result.res?.data || {})
          return
        }
        if (result?.analysisComponentId) {
          this.setAnalysisStateFromResponse(result.analysisComponentId, result.result || {})
          return
        }
        if (result?.summaryComponentId) {
          summaryRows[result.summaryComponentId] = result.row || {}
          return
        }
        if (result?.componentId) {
          if (!aggregateRows[result.componentId]) {
            aggregateRows[result.componentId] = []
          }
          aggregateRows[result.componentId].push(result)
        }
      })
      this.aggregateRows = aggregateRows
      this.summaryRows = summaryRows
      this.lastParams = basePayload.params
      this.lastMode = needsDetailRows ? 'DETAIL' : 'AGGREGATE'
      this.$nextTick(this.renderCharts)
    },
    layoutNeedsDetailRows() {
      return this.flatComponents(this.layoutComponents).some(component => this.componentNeedsDetailRows(component))
    },
    componentNeedsDetailRows(component) {
      return component?.type === 'TABLE'
    },
    async handleRuntimeButtonAction(component) {
      const action = component?.actionCode || 'QUERY'
      if (action === 'QUERY') {
        await this.runQuery(component?.payload?.queryMode || 'DETAIL')
        return
      }
      if (action === 'RESET') {
        this.resetQueryParams()
        return
      }
      ElMessage.warning('未支持的按钮动作')
    },
    resetQueryParams() {
      this.form.params = {}
      this.form.dateRange = []
      this.initDateFilterDefaults()
      this.normalizeOptionFilterValues()
      this.initDimensionSelectorDefaults()
      this.resetDataComponentPages()
      ElMessage.success('查询条件已重置')
    },
    resetDataComponentPages() {
      this.pagination.pageNum = 1
      Object.values(this.tableState || {}).forEach(state => {
        state.pageNum = 1
      })
      Object.values(this.analysisState || {}).forEach(state => {
        state.pageNum = 1
      })
    },
    resolveQueryMode(mode) {
      if (mode === 'DETAIL' && this.dimensionSelectorFilters().length && !this.layoutComponents.length) {
        return 'AGGREGATE'
      }
      return mode
    },
    buildQueryParams() {
      const params = { ...this.form.params }
      this.filters
        .filter(filter => this.isOptionFilter(filter))
        .forEach(filter => {
          const key = filter.filterCode || filter.fieldName
          const value = params[key]
          if (value === ALL_OPTION_VALUE || (Array.isArray(value) && value.includes(ALL_OPTION_VALUE))) {
            delete params[key]
          }
        })
      this.dimensionSelectorFilters().forEach(filter => {
        delete params[filter.filterCode]
      })
      if (this.form.dateRange?.length === 2) {
        params.startDate = this.form.dateRange[0]
        params.endDate = this.form.dateRange[1]
      }
      return params
    },
    buildQueryPayload(mode = this.lastMode || 'DETAIL') {
      const selectedDimensionCode = this.selectedDimensionCode()
      return {
        templateCode: this.form.templateCode,
        queryMode: mode,
        dimensionCode: mode === 'AGGREGATE' ? selectedDimensionCode : undefined,
        pageNum: mode === 'DETAIL' ? this.pagination.pageNum : 1,
        pageSize: mode === 'DETAIL' ? this.pagination.pageSize : undefined,
        params: this.buildQueryParams()
      }
    },
    initAnalysisState() {
      const state = {}
      ;(this.analysisViews || []).forEach(view => {
        const dimensionCodes = (view.allowedDimensions || []).map(dimension => dimension.dimensionCode).filter(Boolean)
        const defaultCodes = dimensionCodes.length ? dimensionCodes : (view.defaultDimensionCode ? [view.defaultDimensionCode] : [])
        const component = this.analysisComponentForView(view.analysisCode)
        const viewWithComponentSort = {
          ...view,
          defaultSort: view.defaultSort || component?.defaultSort
        }
        const sortItems = this.normalizeAnalysisSortItemsForView(viewWithComponentSort, Array.isArray(component?.defaultSorts) ? component.defaultSorts : null)
        const firstSort = sortItems[0] || { sortCode: 'dimension_value', sortOrder: 'ASC' }
        state[view.analysisCode] = {
          dimensionCode: defaultCodes[0] || view.defaultDimensionCode,
          dimensionCodes: defaultCodes,
          defaultSortItems: sortItems,
          sortItems,
          sortCode: firstSort.sortCode || 'dimension_value',
          sortOrder: firstSort.sortOrder || 'ASC',
          loading: false,
          fields: [],
          rows: [],
          totalRow: null,
          pageNum: 1,
          pageSize: this.safeAnalysisPageSize(null),
          total: 0
        }
      })
      this.analysisState = state
      this.dimensionSelectorFilters().forEach(filter => {
        if (!this.toDimensionCodeArray(this.form.params[filter.filterCode]).length) {
          const options = this.dimensionSelectorOptions(filter).map(option => option.value).filter(Boolean)
          const defaultCodes = this.dimensionSelectorDefaultCodes(filter)
          if (options.length) {
            this.form.params[filter.filterCode] = defaultCodes.length ? defaultCodes : options
          }
        }
      })
    },
    analysisView(analysisCode) {
      return (this.analysisViews || []).find(view => view.analysisCode === analysisCode) || null
    },
    analysisComponentForView(analysisCode) {
      return this.flatComponents(this.layoutComponents).find(component =>
        component.type === 'ANALYSIS_TABLE' && component.analysisCode === analysisCode
      ) || null
    },
    analysisStateFor(component) {
      const analysisCode = component?.analysisCode
      if (!analysisCode) {
        return {}
      }
      if (!this.analysisState[analysisCode]) {
        const view = this.analysisView(analysisCode)
        const dimensionCodes = (view?.allowedDimensions || []).map(dimension => dimension.dimensionCode).filter(Boolean)
        const defaultCodes = dimensionCodes.length ? dimensionCodes : (view?.defaultDimensionCode ? [view.defaultDimensionCode] : [])
        const viewWithComponentSort = {
          ...view,
          defaultSort: view?.defaultSort || component?.defaultSort
        }
        const sortItems = this.normalizeAnalysisSortItemsForView(viewWithComponentSort, Array.isArray(component?.defaultSorts) ? component.defaultSorts : null)
        const firstSort = sortItems[0] || { sortCode: 'dimension_value', sortOrder: 'ASC' }
        this.analysisState[analysisCode] = {
          dimensionCode: defaultCodes[0] || '',
          dimensionCodes: defaultCodes,
          defaultSortItems: sortItems,
          sortItems,
          sortCode: firstSort.sortCode || 'dimension_value',
          sortOrder: firstSort.sortOrder || 'ASC',
          loading: false,
          fields: [],
          rows: [],
          totalRow: null,
          pageNum: 1,
          pageSize: this.safeAnalysisPageSize(component),
          total: 0
        }
      }
      return this.analysisState[analysisCode]
    },
    async queryAnalysisComponent(component) {
      const view = this.analysisView(component.analysisCode)
      if (!view) {
        return null
      }
      const state = this.analysisStateFor(component)
      state.loading = true
      try {
        const payload = this.buildAnalysisPayload(component, view, state)
        const res = await queryAnalysisReport(payload)
        const data = res.data || {}
        state.fields = data.fields || []
        state.rows = data.rows || []
        state.totalRow = data.totalRow || null
        state.pageNum = data.pageNum || payload.pageNum
        state.pageSize = data.pageSize || payload.pageSize
        state.total = data.total ?? data.rowCount ?? state.rows.length
        return data
      } finally {
        state.loading = false
      }
    },
    setAnalysisStateFromResponse(componentId, data = {}) {
      const component = this.findComponentById(componentId)
      if (!component?.analysisCode) {
        return
      }
      const state = this.analysisStateFor(component)
      this.analysisState = {
        ...this.analysisState,
        [component.analysisCode]: {
          ...state,
          fields: data.fields || [],
          rows: data.rows || [],
          totalRow: data.totalRow || null,
          pageNum: data.pageNum || state.pageNum || 1,
          pageSize: data.pageSize || state.pageSize || this.safeAnalysisPageSize(component),
          total: data.total ?? data.rowCount ?? (data.rows || []).length,
          loading: false
        }
      }
    },
    buildAnalysisPayload(component, view, state) {
      const sortItems = this.analysisRequestSortItems(component, view, state)
      const firstSort = sortItems[0] || { sortCode: 'dimension_value', sortOrder: 'ASC' }
      return {
        templateCode: this.form.templateCode,
        analysisCode: component.analysisCode,
        componentId: component.id,
        dimensionCode: this.analysisComponentDimensionCodes(component, view, state)[0] || view.defaultDimensionCode,
        dimensionCodes: this.analysisComponentDimensionCodes(component, view, state),
        params: this.buildQueryParams(),
        sortItems,
        sortCode: firstSort.sortCode || 'dimension_value',
        sortOrder: firstSort.sortOrder || 'ASC',
        pageNum: state.pageNum || 1,
        pageSize: this.safeAnalysisPageSize(component, state.pageSize)
      }
    },
    normalizeAnalysisSortOrder(order) {
      const value = String(order || '').toUpperCase()
      return value === 'DESC' || value === 'DESCENDING' ? 'DESC' : 'ASC'
    },
    analysisSortDimensionCode(index = 0) {
      return index === 0 ? 'dimension_value' : `dimension_value_${index}`
    },
    analysisSortFieldCodesForView(view) {
      const dimensionCodes = (view?.allowedDimensions || []).map((dimension, index) => this.analysisSortDimensionCode(index))
      const metricCodes = (view?.metrics || []).map(metric => metric.metricCode).filter(Boolean)
      return new Set([...dimensionCodes, ...metricCodes, 'dimension_value'])
    },
    normalizeAnalysisSortItemsForView(view, source = null) {
      const hasSource = Array.isArray(source)
      const hasViewSorts = Array.isArray(view?.defaultSorts)
      const rawItems = hasSource ? source : (hasViewSorts ? view.defaultSorts : [])
      const legacySortCode = view?.defaultSortCode || view?.defaultSort?.sortCode
      const legacyOrder = view?.defaultSortOrder || view?.defaultSort?.order || view?.defaultSort?.sortOrder
      const items = hasSource || hasViewSorts
        ? rawItems
        : (legacySortCode ? [{ sortCode: legacySortCode, sortOrder: legacyOrder }] : [{ sortCode: 'dimension_value', sortOrder: 'ASC' }])
      const validCodes = this.analysisSortFieldCodesForView(view)
      const seen = new Set()
      return items
        .map(item => ({
          sortCode: item?.sortCode || '',
          sortOrder: this.normalizeAnalysisSortOrder(item?.sortOrder || item?.order)
        }))
        .filter(item => {
          if (!item.sortCode || seen.has(item.sortCode) || !validCodes.has(item.sortCode)) {
            return false
          }
          seen.add(item.sortCode)
          return true
        })
    },
    analysisRequestSortItems(component, view, state) {
      return this.normalizeAnalysisSortItemsForView(view, state?.sortItems?.length ? state.sortItems : null)
    },
    analysisComponentDimensionCodes(component, view, state) {
      const selectorComponent = this.selectorComponentForAnalysis(component)
      if (selectorComponent) {
        const selected = this.selectorDimensionCodes(selectorComponent)
        if (selected.length) {
          return selected
        }
      }
      const selector = this.analysisDimensionSelector(component)
      if (selector) {
        const selected = this.normalizeDimensionSelectorSelectedCodes(selector, this.form.params[selector.filterCode])
        if (selected.length) {
          return selected
        }
      }
      const stateCodes = this.toDimensionCodeArray(state.dimensionCodes || state.dimensionCode)
      if (stateCodes.length) {
        return stateCodes
      }
      if (selector) {
        const options = this.dimensionSelectorOptions(selector).map(option => option.value).filter(Boolean)
        const defaultCodes = this.dimensionSelectorDefaultCodes(selector)
        return defaultCodes.length ? defaultCodes : (options.length ? options : (view.defaultDimensionCode ? [view.defaultDimensionCode] : []))
      }
      return view.defaultDimensionCode ? [view.defaultDimensionCode] : []
    },
    analysisDimensionSelector(component) {
      const selectorId = component?.dimensionSelectorId
      if (!selectorId) {
        return this.dimensionSelectorFilters()[0] || null
      }
      return this.dimensionSelectorFilters().find(filter => filter.filterCode === selectorId || filter.uid === selectorId) || null
    },
    analysisDimensionItems(component) {
      const selector = this.analysisDimensionSelector(component)
      if (selector) {
        return this.dimensionSelectorOptions(selector).map(option => ({
          dimensionCode: option.value,
          dimensionLabel: option.label,
          fieldName: option.fieldName || '',
          formatPattern: option.formatPattern || 'RAW'
        }))
      }
      return (this.analysisView(component?.analysisCode)?.allowedDimensions || []).map(dimension => ({
        dimensionCode: dimension.dimensionCode,
        dimensionLabel: dimension.dimensionLabel,
        fieldName: dimension.fieldName || dimension.dimensionCode,
        formatPattern: dimension.formatPattern || 'RAW'
      }))
    },
    selectorComponentForAnalysis(component) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return null
      }
      return this.flatComponents(this.layoutComponents).find(item =>
        item.type === 'DIMENSION_SELECTOR' &&
        this.selectorAnalysisCodes(item).includes(component.analysisCode)
      ) || null
    },
    analysisDimensionSourceItems(component) {
      const selectorComponent = this.selectorComponentForAnalysis(component)
      return selectorComponent ? this.dimensionSelectorComponentOptions(selectorComponent) : this.analysisDimensionItems(component)
    },
    analysisDimensionForCode(component, dimensionCode, dimensionIndex = 0) {
      const sourceDimensions = this.analysisDimensionSourceItems(component)
      return sourceDimensions.find(dimension => dimension.dimensionCode === dimensionCode || dimension.value === dimensionCode) ||
        sourceDimensions[dimensionIndex] ||
        this.analysisDimensionItems(component).find(dimension => dimension.dimensionCode === dimensionCode) ||
        this.analysisDimensionItems(component)[dimensionIndex] ||
        null
    },
    async changeAnalysisDimension(component, dimensionCodes) {
      const nextCodes = this.toDimensionCodeArray(dimensionCodes)
      if (this.componentHasOwnDimensionFields(component) && component?.id) {
        this.form.params[component.id] = nextCodes
      }
      const analysisCodes = this.selectorAnalysisCodes(component)
      analysisCodes.forEach(code => {
        if (this.analysisState[code]) {
          this.analysisState[code].dimensionCode = nextCodes[0] || ''
          this.analysisState[code].dimensionCodes = nextCodes
          this.analysisState[code].pageNum = 1
        }
      })
      const selectorCode = component?.filterCode
      if (selectorCode) {
        this.form.params[selectorCode] = nextCodes
      }
      await this.runLayoutQuery()
    },
    async changeAnalysisSort(component, sort) {
      const state = this.analysisStateFor(component)
      const sortCode = sort?.prop || ''
      const sortOrder = sort?.order === 'descending' ? 'DESC' : 'ASC'
      const view = this.analysisView(component?.analysisCode)
      const defaults = this.normalizeAnalysisSortItemsForView(view, state.defaultSortItems || [])
      if (sortCode) {
        state.sortItems = [
          { sortCode, sortOrder },
          ...defaults.filter(item => item.sortCode !== sortCode)
        ]
      } else {
        state.sortItems = defaults
      }
      const firstSort = state.sortItems[0] || { sortCode: 'dimension_value', sortOrder: 'ASC' }
      state.sortCode = firstSort.sortCode
      state.sortOrder = firstSort.sortOrder
      state.pageNum = 1
      await this.queryAnalysisComponent(component)
    },
    selectorAnalysisCodes(component) {
      if (Array.isArray(component?.analysisCodes) && component.analysisCodes.length) {
        return component.analysisCodes
      }
      if (Array.isArray(component?.targetComponentIds) && component.targetComponentIds.length) {
        return this.layoutComponents
          .filter(item => component.targetComponentIds.includes(item.id))
          .map(item => item.analysisCode)
          .filter(Boolean)
      }
      return this.layoutComponents
        .filter(item => item.type === 'ANALYSIS_TABLE')
        .map(item => item.analysisCode)
        .filter(Boolean)
    },
    analysisDimensionsForSelector(component) {
      const dimensions = []
      const seen = new Set()
      if (this.componentHasOwnDimensionFields(component)) {
        return this.dimensionSelectorComponentOptions(component)
      }
      this.selectorAnalysisCodes(component).forEach(code => {
        const view = this.analysisView(code)
        ;(view?.allowedDimensions || []).forEach(dimension => {
          if (!seen.has(dimension.dimensionCode)) {
            seen.add(dimension.dimensionCode)
            dimensions.push(dimension)
          }
        })
      })
      return dimensions
    },
    componentHasOwnDimensionFields(component) {
      return Array.isArray(component?.dimensionFields) && component.dimensionFields.filter(Boolean).length > 0
    },
    dimensionSelectorComponentCodeTarget(component) {
      return {
        ...component,
        filterCode: component?.id || component?.filterCode || component?.uid
      }
    },
    dimensionSelectorComponentOptions(component) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return []
      }
      if (!this.componentHasOwnDimensionFields(component)) {
        const dimensions = []
        const seen = new Set()
        this.selectorAnalysisCodes(component).forEach(code => {
          const view = this.analysisView(code)
          ;(view?.allowedDimensions || []).forEach(dimension => {
            if (!seen.has(dimension.dimensionCode)) {
              seen.add(dimension.dimensionCode)
              dimensions.push(dimension)
            }
          })
        })
        return dimensions
      }
      const aliases = component.dimensionAliases && typeof component.dimensionAliases === 'object' ? component.dimensionAliases : {}
      const formats = component.dimensionFormats && typeof component.dimensionFormats === 'object' ? component.dimensionFormats : {}
      const codeTarget = this.dimensionSelectorComponentCodeTarget(component)
      return Array.from(new Set(component.dimensionFields.filter(Boolean))).map((fieldName, index) => ({
        dimensionCode: this.dimensionSelectorCode(codeTarget, fieldName, index),
        dimensionLabel: aliases[fieldName] || this.runtimeFieldLabel(fieldName),
        fieldName,
        formatPattern: formats[fieldName] || 'RAW'
      }))
    },
    dimensionSelectorComponentDefaultCodes(component) {
      return this.normalizeDimensionSelectorSelectedCodes(component, component?.selectedDimensionCodes)
    },
    selectorDimensionCodes(component) {
      if (this.componentHasOwnDimensionFields(component)) {
        const selected = this.normalizeDimensionSelectorSelectedCodes(component, this.form.params[component?.id])
        if (selected.length) {
          return selected
        }
        const defaultCodes = this.dimensionSelectorComponentDefaultCodes(component)
        if (defaultCodes.length) {
          return defaultCodes
        }
        return this.dimensionSelectorComponentOptions(component).map(option => option.dimensionCode)
      }
      const code = this.selectorAnalysisCodes(component)[0]
      const stateCodes = code ? this.toDimensionCodeArray(this.analysisState[code]?.dimensionCodes || this.analysisState[code]?.dimensionCode) : []
      if (stateCodes.length) {
        return stateCodes
      }
      return this.toDimensionCodeArray(this.form.params[component?.filterCode])
    },
    toDimensionCodeArray(value) {
      if (Array.isArray(value)) {
        return value.filter(Boolean)
      }
      if (typeof value === 'string') {
        return value.split(',').map(item => item.trim()).filter(Boolean)
      }
      return value ? [value] : []
    },
    analysisRows(component) {
      const rows = this.analysisStateFor(component).rows || []
      const totalRow = this.analysisTotalRow(component)
      return totalRow ? [...rows, totalRow] : rows
    },
    analysisTotal(component) {
      return Number(this.analysisStateFor(component).total) || 0
    },
    analysisPageNum(component) {
      return Number(this.analysisStateFor(component).pageNum) || 1
    },
    analysisPageSize(component) {
      return this.safeAnalysisPageSize(component, this.analysisStateFor(component).pageSize)
    },
    async changeAnalysisPage(component, pageNum) {
      const state = this.analysisStateFor(component)
      state.pageNum = pageNum
      await this.queryAnalysisComponent(component)
    },
    async changeAnalysisPageSize(component, pageSize) {
      const state = this.analysisStateFor(component)
      state.pageSize = this.safeTablePageSize(pageSize)
      state.pageNum = 1
      component.pageSize = state.pageSize
      await this.queryAnalysisComponent(component)
    },
    analysisFields(component) {
      return this.analysisResultFieldsWithDimensionLabels(
        component,
        this.analysisStateFor(component).fields || [],
        this.currentAnalysisDimensionCodes(component)
      )
    },
    analysisDimensionFieldIndex(fieldName) {
      if (fieldName === 'dimension_value') {
        return 0
      }
      const match = String(fieldName || '').match(/^dimension_value_(\d+)$/)
      return match ? Number(match[1]) : -1
    },
    analysisResultFieldsWithDimensionLabels(component, fields = [], dimensionCodes = []) {
      return (fields || []).map(field => {
        const dimensionIndex = this.analysisDimensionFieldIndex(field?.fieldName)
        if (dimensionIndex < 0) {
          return field
        }
        const dimensionCode = dimensionCodes[dimensionIndex] || ''
        const dimension = this.analysisDimensionForCode(component, dimensionCode, dimensionIndex)
        return {
          ...field,
          fieldLabel: dimension?.dimensionLabel || dimension?.label || field.fieldLabel || dimensionCode || field.fieldName,
          formatPattern: dimension?.formatPattern || field.formatPattern
        }
      })
    },
    runtimeVisibleAnalysisFields(component) {
      const fields = this.analysisFields(component)
      const hidden = new Set(Array.isArray(component?.analysisHiddenColumns) ? component.analysisHiddenColumns : [])
      const order = Array.isArray(component?.analysisColumnOrder) ? component.analysisColumnOrder : []
      const fieldMap = new Map(fields.map(field => [field.fieldName, field]))
      const ordered = order.map(fieldName => fieldMap.get(fieldName)).filter(Boolean)
      fields.forEach(field => {
        if (!order.includes(field.fieldName)) {
          ordered.push(field)
        }
      })
      return ordered.filter(field => !hidden.has(field.fieldName))
    },
    analysisColumnWidth(component, field) {
      const columnKey = this.analysisColumnKey(component, field)
      const widths = component?.analysisColumnWidths && typeof component.analysisColumnWidths === 'object'
        ? component.analysisColumnWidths
        : {}
      const width = Number(widths[columnKey])
      if (Number.isFinite(width) && width > 0) {
        return Math.max(80, Math.min(Math.floor(width), 520))
      }
      return this.isAnalysisDimensionField(field?.fieldName) ? 160 : 120
    },
    analysisColumnKey(component, field) {
      if (this.isAnalysisDimensionField(field?.fieldName)) {
        const match = String(field.fieldName || '').match(/^dimension_value_(\d+)$/)
        const index = match ? Number(match[1]) : 0
        const dimensionCode = this.currentAnalysisDimensionCodes(component)[index]
        return `analysis_dimension:${dimensionCode || ''}`
      }
      const metric = this.analysisMetricByCode(component, field?.fieldName)
      return metric ? `analysis_metric:${metric.metricCode || field?.fieldName || ''}` : `analysis_metric:${field?.fieldName || ''}`
    },
    analysisTotalRow(component) {
      return this.analysisStateFor(component).totalRow
    },
    analysisLoading(component) {
      return Boolean(this.analysisStateFor(component).loading)
    },
    analysisSortable(field) {
      return Boolean(field?.fieldName)
    },
    isAnalysisDimensionField(fieldName) {
      return fieldName === 'dimension_value' || /^dimension_value_\d+$/.test(String(fieldName || ''))
    },
    canDrillAnalysisRow(component, row) {
      return Boolean(component?.analysisCode && row && row !== this.analysisTotalRow(component))
    },
    canDrillAnalysisCell(component, field, row) {
      if (!this.canDrillAnalysisRow(component, row) || !field?.fieldName) {
        return false
      }
      if (this.isAnalysisDimensionField(field.fieldName)) {
        return false
      }
      return this.analysisMetricDrillEnabled(component, field.fieldName)
    },
    analysisMetricDrillEnabled(component, fieldName) {
      const metric = this.analysisMetricByCode(component, fieldName)
      return Number(metric?.drillEnabled) === 1
    },
    analysisMetricByCode(component, metricCode) {
      const metrics = Array.isArray(component?.metrics) ? component.metrics : []
      const metricCodes = Array.isArray(component?.metricCodes) ? component.metricCodes : []
      const index = metricCodes.indexOf(metricCode)
      if (index >= 0) {
        return metrics.find(metric => metric.metricCode === metricCode || metric.fieldName === metricCode) || metrics[index]
      }
      const viewMetric = (this.analysisView(component?.analysisCode)?.metrics || [])
        .find(metric => metric.metricCode === metricCode || metric.fieldName === metricCode)
      const layoutMetric = metrics.find(metric => metric.metricCode === metricCode || metric.fieldName === metricCode)
      if (viewMetric) {
        return {
          ...layoutMetric,
          ...viewMetric,
          drillEnabled: Number(viewMetric.drillEnabled) === 1 || Number(layoutMetric?.drillEnabled) === 1 ? 1 : 0,
          drillDatasetCode: layoutMetric?.drillDatasetCode || viewMetric.drillDatasetCode || '',
          drillColumns: this.normalizeDrillColumns(layoutMetric?.drillColumns || viewMetric.drillColumns || [])
        }
      }
      return layoutMetric
    },
    async openAnalysisDrillDetail(component, row, field = null) {
      if (!this.canDrillAnalysisRow(component, row)) {
        return
      }
      this.analysisDrill.visible = true
      this.analysisDrill.component = component
      this.analysisDrill.field = field ? { ...field } : null
      this.analysisDrill.row = { ...row }
      this.analysisDrill.dimensionCodes = this.currentAnalysisDimensionCodes(component)
      this.analysisDrill.pageNum = 1
      this.analysisDrill.pageSize = this.safeTablePageSize(this.analysisDrill.pageSize)
      this.analysisDrill.fields = []
      this.analysisDrill.rows = []
      this.analysisDrill.total = 0
      await this.loadAnalysisDrillDetail()
    },
    async loadAnalysisDrillDetail() {
      const component = this.analysisDrill.component
      if (!component?.analysisCode || !this.analysisDrill.row) {
        return
      }
      this.analysisDrill.loading = true
      try {
        const res = await queryAnalysisDrillDetail(this.buildAnalysisDrillPayload())
        const data = res.data || {}
        this.analysisDrill.fields = data.fields || []
        this.analysisDrill.rows = data.rows || []
        this.analysisDrill.pageNum = data.pageNum || this.analysisDrill.pageNum
        this.analysisDrill.pageSize = data.pageSize || this.analysisDrill.pageSize
        this.analysisDrill.total = data.total ?? this.analysisDrill.rows.length
      } finally {
        this.analysisDrill.loading = false
      }
    },
    buildAnalysisDrillPayload() {
      const component = this.analysisDrill.component
      const metric = this.analysisDrillMetric(component)
      return {
        templateCode: this.form.templateCode,
        analysisCode: component?.analysisCode,
        componentId: component?.id,
        detailComponentId: metric?.drillDatasetCode ? '' : this.analysisDrillDetailComponentId(component),
        drillDatasetCode: metric?.drillDatasetCode || '',
        metricCode: metric?.metricCode || this.analysisDrill.field?.fieldName || '',
        drillColumns: this.metricVisibleDrillColumns(metric),
        params: this.buildQueryParams(),
        dimensionCodes: this.analysisDrill.dimensionCodes,
        row: this.analysisDrill.row,
        pageNum: this.analysisDrill.pageNum,
        pageSize: this.analysisDrill.pageSize
      }
    },
    analysisDrillMetric(component) {
      const fieldName = this.analysisDrill.field?.fieldName
      return fieldName ? this.analysisMetricByCode(component, fieldName) : null
    },
    analysisDrillDetailComponentId(component) {
      const tableComponents = this.flatComponents(this.layoutComponents).filter(item => item.type === 'TABLE')
      if (!tableComponents.length) {
        return ''
      }
      const sameDataset = tableComponents.find(item =>
        (item.datasetCode || '') === (component?.datasetCode || '')
      )
      return (sameDataset || tableComponents[0]).id || ''
    },
    currentAnalysisDimensionCodes(component) {
      const view = this.analysisView(component?.analysisCode)
      const state = this.analysisStateFor(component)
      return view ? this.analysisComponentDimensionCodes(component, view, state) : this.toDimensionCodeArray(state.dimensionCodes || state.dimensionCode)
    },
    analysisDrillPathItems() {
      const component = this.analysisDrill.component
      const row = this.analysisDrill.row || {}
      return this.analysisDrill.dimensionCodes.map((dimensionCode, index) => {
        const fieldName = index === 0 ? 'dimension_value' : `dimension_value_${index}`
        const value = row[fieldName]
        const dimension = this.analysisDimensionForCode(component, dimensionCode, index)
        return `${this.analysisDimensionLabel(component, dimensionCode, index)}=${this.formatDisplayValue(value, dimension?.formatPattern || 'RAW')}`
      })
    },
    analysisDimensionLabel(component, dimensionCode, dimensionIndex = 0) {
      const dimension = this.analysisDimensionForCode(component, dimensionCode, dimensionIndex)
      if (dimension?.dimensionLabel || dimension?.label) {
        return dimension.dimensionLabel || dimension.label
      }
      const viewDimension = (this.analysisView(component?.analysisCode)?.allowedDimensions || [])
        .find(dimension => dimension.dimensionCode === dimensionCode)
      if (viewDimension?.dimensionLabel) {
        return viewDimension.dimensionLabel
      }
      const selector = this.analysisDimensionSelector(component)
      const options = selector ? this.dimensionSelectorOptions(selector) : []
      const option = options.find(item => item.value === dimensionCode) || options[dimensionIndex]
      return option?.label || dimensionCode || '维度'
    },
    async changeAnalysisDrillPage(pageNum) {
      this.analysisDrill.pageNum = pageNum
      await this.loadAnalysisDrillDetail()
    },
    async changeAnalysisDrillPageSize(pageSize) {
      this.analysisDrill.pageSize = this.safeTablePageSize(pageSize)
      this.analysisDrill.pageNum = 1
      await this.loadAnalysisDrillDetail()
    },
    resetAnalysisDrill() {
      this.analysisDrill = {
        visible: false,
        loading: false,
        component: null,
        field: null,
        row: null,
        dimensionCodes: [],
        fields: [],
        rows: [],
        total: 0,
        pageNum: 1,
        pageSize: 20
      }
    },
    safeAnalysisPageSize(component, preferred) {
      return this.safeTablePageSize(preferred || component?.pageSize || 10)
    },
    async changePage(component, pageNum) {
      if (component?.type === 'TABLE') {
        this.ensureTableState(component).pageNum = pageNum
      } else {
        this.pagination.pageNum = pageNum
      }
      await this.runCurrentDetailPage()
    },
    async changePageSize(component, pageSize) {
      if (component?.type === 'TABLE') {
        const state = this.ensureTableState(component)
        state.pageSize = this.safeTablePageSize(pageSize)
        state.pageNum = 1
        component.pageSize = state.pageSize
      } else {
        this.pagination.pageSize = this.safeTablePageSize(pageSize)
        this.pagination.pageNum = 1
      }
      await this.runCurrentDetailPage()
    },
    async runCurrentDetailPage() {
      if (!this.form.templateCode || !this.validateParams()) {
        return
      }
      this.loading = true
      try {
        if (this.layoutComponents.length) {
          this.resultView = 'LAYOUT'
          await this.runLayoutQuery()
        } else {
          this.resultView = 'TABLE'
          const payload = this.buildQueryPayload('DETAIL')
          const res = await queryReport(payload)
          this.rows = res.data?.rows || []
          this.columns = res.data?.fields || []
          this.total = res.data?.total ?? this.rows.length
          this.lastParams = payload.params
          this.lastMode = 'DETAIL'
        }
      } finally {
        this.loading = false
      }
    },
    safeTablePageSize(value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number < 1) {
        return 20
      }
      return Math.max(5, Math.min(Math.floor(number), 200))
    },
    ensureTableState(component) {
      const id = component?.id || '_default'
      if (!this.tableState[id]) {
        this.tableState[id] = {
          rows: [],
          fields: [],
          total: 0,
          pageNum: 1,
          pageSize: this.safeTablePageSize(component?.pageSize || this.pagination.pageSize)
        }
      }
      return this.tableState[id]
    },
    setTableStateFromResponse(componentId, data) {
      const component = this.findComponentById(componentId)
      const state = this.ensureTableState(component || { id: componentId })
      this.tableState = {
        ...this.tableState,
        [componentId]: {
          ...state,
          rows: data.rows || [],
          fields: data.fields || [],
          total: data.total ?? (data.rows || []).length,
          pageNum: data.pageNum || state.pageNum,
          pageSize: data.pageSize || state.pageSize
        }
      }
    },
    runtimeTableState(component) {
      return this.ensureTableState(component)
    },
    runtimeTableRows(component) {
      return this.runtimeTableState(component).rows || []
    },
    runtimeTableTotal(component) {
      return this.runtimeTableState(component).total || 0
    },
    runtimeTablePageNum(component) {
      return this.runtimeTableState(component).pageNum || 1
    },
    runtimeTablePageSize(component) {
      return this.runtimeTableState(component).pageSize || this.safeTablePageSize(component?.pageSize || this.pagination.pageSize)
    },
    validateParams() {
      for (const filter of this.filters) {
        if (filter.componentType === 'DIMENSION_SELECTOR') {
          continue
        }
        const value = this.form.params[filter.filterCode]
        const empty = value === undefined || value === null || value === '' ||
          (Array.isArray(value) && value.length === 0)
        if (filter.requiredFlag === 1 && empty) {
          ElMessage.warning(`请填写必填条件：${filter.filterLabel}`)
          return false
        }
        if (!empty && (filter.operatorCode === 'BETWEEN' || filter.componentType === 'DATE_RANGE')) {
          if (!Array.isArray(value) || value.length < 2 || !value[0] || !value[1]) {
            ElMessage.warning(`请完整填写区间条件：${filter.filterLabel}`)
            return false
          }
        }
        if (!empty && filter.operatorCode === 'IN' && Array.isArray(value) && value.length === 0) {
          ElMessage.warning(`请选择条件：${filter.filterLabel}`)
          return false
        }
      }
      return true
    },
    filterOptions(filter) {
      const config = this.parseOptionsConfig(filter.optionsConfig)
      const prependAll = options => {
        const normalized = options.filter(option => option?.value !== ALL_OPTION_VALUE)
        return [{ label: '全部', value: ALL_OPTION_VALUE }, ...normalized]
      }
      if (config.source === 'DIM' || config.dimId) {
        return prependAll(this.dimOptions[this.dimOptionCacheKey(filter)] || [])
      }
      const options = Array.isArray(config.options) ? config.options : []
      const normalizedOptions = options.map(option => {
        if (typeof option === 'string') {
          return { label: option, value: option }
        }
        return {
          label: option.label ?? option.value,
          value: option.value ?? option.label
        }
      })
      const visibleOptions = filter?.componentType === 'SELECT' && config.optionPageEnabled === true
        ? normalizedOptions.slice(0, this.normalizeOptionPageSize(config.optionPageSize))
        : normalizedOptions
      return prependAll(visibleOptions)
    },
    filterTreeOptions(filter) {
      return this.buildTreeOptions(this.filterOptions(filter))
    },
    buildTreeOptions(options) {
      const nodeMap = new Map()
      const roots = []
      ;(options || []).forEach(option => {
        const value = option?.value
        if (value === null || value === undefined || value === '') {
          return
        }
        nodeMap.set(String(value), {
          ...option,
          value,
          label: option.label || value,
          children: []
        })
      })
      nodeMap.forEach(node => {
        const parentValue = node.parentValue
        const parent = parentValue === null || parentValue === undefined || parentValue === ''
          ? null
          : nodeMap.get(String(parentValue))
        if (parent && parent.value !== node.value) {
          parent.children.push(node)
        } else {
          roots.push(node)
        }
      })
      const prune = nodes => nodes.map(node => {
        const next = { ...node }
        next.children = prune(next.children || [])
        if (!next.children.length) {
          delete next.children
        }
        return next
      })
      return prune(roots)
    },
    dimensionSelectorFilters() {
      return (this.filters || []).filter(filter => filter.componentType === 'DIMENSION_SELECTOR')
    },
    selectedDimensionCode() {
      const filter = this.dimensionSelectorFilters()[0]
      if (!filter) {
        return ''
      }
      return this.normalizeDimensionSelectorSelectedCodes(filter, this.form.params[filter.filterCode])[0] || this.dimensionSelectorOptions(filter)[0]?.value || ''
    },
    dimensionSelectorOptions(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const fields = Array.isArray(config.dimensionFields) ? config.dimensionFields : []
      const aliases = config.dimensionAliases && typeof config.dimensionAliases === 'object' ? config.dimensionAliases : {}
      const formats = config.dimensionFormats && typeof config.dimensionFormats === 'object' ? config.dimensionFormats : {}
      const options = fields.map((fieldName, index) => ({
        label: aliases[fieldName] || this.runtimeFieldLabel(fieldName),
        value: this.dimensionSelectorCode(filter, fieldName, index),
        fieldName,
        formatPattern: formats[fieldName] || 'RAW'
      }))
      if (options.length) {
        return options
      }
      return (this.dimensions || []).map(dimension => ({
        label: dimension.dimensionLabel || this.runtimeFieldLabel(dimension.fieldName),
        value: dimension.dimensionCode,
        fieldName: dimension.fieldName,
        formatPattern: dimension.formatPattern || 'RAW'
      }))
    },
    dimensionSelectorDefaultCodes(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      return this.normalizeDimensionSelectorSelectedCodes(filter, config.defaultDimensionCodes)
    },
    normalizeDimensionSelectorDisplayStyle(value, fallback = '') {
      const style = String(value || '').toUpperCase()
      if (style === 'SEGMENTED') {
        return 'BUTTON'
      }
      if (['BUTTON', 'CHECKBOX', 'SELECT'].includes(style)) {
        return style
      }
      return fallback
    },
    dimensionSelectorDisplayStyle(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const explicit = this.normalizeDimensionSelectorDisplayStyle(filter?.displayStyle || config.displayStyle)
      if (explicit) {
        return explicit
      }
      return this.dimensionSelectorOptions(filter).length > 4 ? 'SELECT' : 'BUTTON'
    },
    dimensionSelectorComponentStyle(component) {
      return this.normalizeDimensionSelectorDisplayStyle(component?.style, 'BUTTON')
    },
    dimensionSelectorCode(filter, fieldName, index = 0) {
      const base = this.safeCode(filter?.filterCode || filter?.uid || 'dimension')
      return `${base}_${this.safeCode(fieldName)}`
    },
    legacyDimensionSelectorCode(filter, fieldName, index = 0) {
      const base = this.safeCode(filter?.filterCode || filter?.uid || 'dimension')
      return `${base}_${index}_${this.safeCode(fieldName)}`
    },
    dimensionSelectorTargetOptions(target) {
      if (target?.type === 'DIMENSION_SELECTOR') {
        return this.dimensionSelectorComponentOptions(target).map(option => ({
          ...option,
          value: option.dimensionCode,
          label: option.dimensionLabel
        }))
      }
      return this.dimensionSelectorOptions(target)
    },
    dimensionSelectorFieldNameForCode(target, dimensionCode) {
      const code = String(dimensionCode || '')
      if (!code) {
        return ''
      }
      const options = this.dimensionSelectorTargetOptions(target)
      const current = options.find(option => option.value === code || option.dimensionCode === code)
      if (current) {
        return current.fieldName || ''
      }
      const legacy = options.find((option, index) =>
        this.legacyDimensionSelectorCode(target, option.fieldName, index) === code
      )
      return legacy?.fieldName || ''
    },
    normalizeDimensionSelectorSelectedCodes(target, dimensionCodes) {
      const selectedFields = this.toDimensionCodeArray(dimensionCodes)
        .map(code => this.dimensionSelectorFieldNameForCode(target, code))
        .filter(Boolean)
      if (!selectedFields.length) {
        return []
      }
      const selected = new Set(selectedFields)
      return this.dimensionSelectorTargetOptions(target)
        .filter(option => selected.has(option.fieldName))
        .map(option => option.value || option.dimensionCode)
    },
    initDimensionSelectorDefaults() {
      this.dimensionSelectorFilters().forEach(filter => {
        const options = this.dimensionSelectorOptions(filter)
        const optionValues = options.map(option => option.value).filter(Boolean)
        if (!optionValues.length) {
          return
        }
        const selected = this.normalizeDimensionSelectorSelectedCodes(filter, this.form.params[filter.filterCode])
        const defaultCodes = this.dimensionSelectorDefaultCodes(filter)
        this.form.params[filter.filterCode] = selected.length ? selected : (defaultCodes.length ? defaultCodes : optionValues)
      })
      this.flatComponents(this.layoutComponents)
        .filter(component => component.type === 'DIMENSION_SELECTOR' && this.componentHasOwnDimensionFields(component))
        .forEach(component => {
          const key = component.id
          const optionValues = this.dimensionSelectorComponentOptions(component).map(option => option.dimensionCode).filter(Boolean)
          if (!key || !optionValues.length) {
            return
          }
          const selected = this.normalizeDimensionSelectorSelectedCodes(component, this.form.params[key])
          const defaultCodes = this.dimensionSelectorComponentDefaultCodes(component)
          this.form.params[key] = selected.length ? selected : (defaultCodes.length ? defaultCodes : optionValues)
        })
    },
    initDateFilterDefaults() {
      ;(this.filters || []).forEach(filter => {
        const key = filter.filterCode || filter.fieldName
        if (!key || this.form.params[key] !== undefined) {
          return
        }
        const value = this.resolveFilterDefaultValue(filter)
        if (value !== undefined) {
          this.form.params[key] = value
        }
      })
    },
    resolveFilterDefaultValue(filter) {
      if (!['DATE', 'DATE_RANGE'].includes(filter?.componentType) || !filter.defaultValue) {
        return undefined
      }
      if (filter.componentType === 'DATE_RANGE') {
        const range = this.parseDateRangeDefault(filter.defaultValue)
        const start = this.resolveRelativeDate(range.start)
        const end = this.resolveRelativeDate(range.end)
        return start || end ? [start || end, end || start] : undefined
      }
      return this.resolveRelativeDate(filter.defaultValue) || undefined
    },
    parseDateRangeDefault(value) {
      try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value
        return {
          start: parsed?.start || '',
          end: parsed?.end || ''
        }
      } catch (e) {
        const parts = String(value || '').split(',').map(item => item.trim())
        return {
          start: parts[0] || '',
          end: parts[1] || ''
        }
      }
    },
    resolveRelativeDate(code) {
      const normalized = String(code || '').trim().toUpperCase()
      if (!RELATIVE_DATE_CODES.includes(normalized)) {
        return ''
      }
      const date = new Date()
      if (normalized === 'YESTERDAY') {
        date.setDate(date.getDate() - 1)
      } else if (normalized === 'ONE_WEEK_AGO') {
        date.setDate(date.getDate() - 7)
      } else if (normalized === 'ONE_MONTH_AGO') {
        date.setMonth(date.getMonth() - 1)
      } else if (normalized === 'CURRENT_MONTH_START') {
        date.setDate(1)
      } else if (normalized === 'CURRENT_MONTH_END') {
        date.setMonth(date.getMonth() + 1, 0)
      } else if (normalized === 'PREVIOUS_MONTH_START') {
        date.setMonth(date.getMonth() - 1, 1)
      } else if (normalized === 'PREVIOUS_MONTH_END') {
        date.setDate(0)
      }
      return this.formatDateOnly(date)
    },
    formatDateOnly(date) {
      const pad = value => String(value).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    },
    parseOptionsConfig(optionsConfig) {
      try {
        return typeof optionsConfig === 'string' ? JSON.parse(optionsConfig || '{}') : (optionsConfig || {})
      } catch (e) {
        return {}
      }
    },
    normalizeOptionPageSize(value) {
      const parsed = Number(value)
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return 50
      }
      return Math.max(10, Math.min(Math.floor(parsed), 1000))
    },
    optionPageLimit(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      if (filter?.componentType !== 'SELECT' || config.optionPageEnabled !== true) {
        return 500
      }
      return this.normalizeOptionPageSize(config.optionPageSize)
    },
    isOptionFilter(filter) {
      return ['SELECT', 'TREE_SELECT'].includes(filter?.componentType)
    },
    isMultipleFilter(filter) {
      if (!filter || !this.isOptionFilter(filter)) {
        return false
      }
      if (filter.operatorCode === 'IN' || filter.multiple === true) {
        return true
      }
      return this.parseOptionsConfig(filter.optionsConfig).multiple === true
    },
    normalizeOptionFilterValues() {
      ;(this.filters || []).filter(filter => this.isOptionFilter(filter)).forEach(filter => {
        filter.multiple = this.isMultipleFilter(filter)
        if (filter.multiple && filter.operatorCode !== 'IN') {
          filter.operatorCode = 'IN'
        }
        const key = filter.filterCode || filter.fieldName
        if (!key || this.form.params[key] === undefined) {
          if (key) {
            this.form.params[key] = filter.multiple ? [ALL_OPTION_VALUE] : ALL_OPTION_VALUE
          }
          return
        }
        this.form.params[key] = filter.multiple
          ? (Array.isArray(this.form.params[key]) ? this.form.params[key] : [this.form.params[key]].filter(Boolean))
          : (Array.isArray(this.form.params[key]) ? this.form.params[key][0] || '' : this.form.params[key])
      })
    },
    async loadDimOptionsForFilters() {
      await Promise.all(this.filters
        .filter(filter => ['SELECT', 'TREE_SELECT'].includes(filter.componentType))
        .map(filter => this.loadDimOptionsForFilter(filter)))
    },
    async loadDimOptionsForFilter(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const dimId = config.dimId
      if (!(config.source === 'DIM' || dimId) || !dimId) {
        return
      }
      const cascadeEnabled = filter.componentType === 'SELECT' &&
        (config.cascadeEnabled === true || Boolean(config.parentFilterCode))
      const parentFilterCode = cascadeEnabled ? (config.parentFilterCode || '') : ''
      const cascadeField = cascadeEnabled ? (config.cascadeField || config.relCol || '') : ''
      const parentValue = filter.componentType === 'TREE_SELECT' ? '' : (parentFilterCode ? this.form.params[parentFilterCode] : '')
      const key = this.dimOptionCacheKey(filter, parentValue)
      const pageLimit = filter.componentType === 'TREE_SELECT' ? 1000 : this.optionPageLimit(filter)
      const pageEnabled = filter.componentType === 'SELECT' && config.optionPageEnabled === true
      try {
        const res = await listDimOptions(dimId, {
          parentValue: Array.isArray(parentValue) ? parentValue[0] : (parentValue || undefined),
          cascadeField: cascadeField || undefined,
          relCol: cascadeField || undefined,
          limit: pageLimit,
          pageNum: pageEnabled ? 1 : undefined,
          pageSize: pageEnabled ? pageLimit : undefined
        })
        this.dimOptions[key] = res.data || []
        this.dimOptions[this.dimOptionCacheKey(filter)] = this.dimOptions[key]
      } catch (e) {
        this.dimOptions[key] = []
        this.dimOptions[this.dimOptionCacheKey(filter)] = []
      }
    },
    dimOptionCacheKey(filter, parentValue = '') {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const cascadeField = config.cascadeField || config.relCol || ''
      return `${filter?.filterCode || filter?.fieldName || ''}:${config.dimId || ''}:${cascadeField}:${parentValue || ''}`
    },
    cascadeParentCode(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const enabled = filter?.componentType === 'SELECT' &&
        (config.cascadeEnabled === true || Boolean(config.parentFilterCode))
      return enabled ? (config.parentFilterCode || '') : ''
    },
    async onQueryParamChange(filter) {
      const changedCode = filter?.filterCode || filter?.fieldName
      if (!changedCode) {
        return
      }
      if (this.isOptionFilter(filter)) {
        this.form.params[changedCode] = this.isMultipleFilter(filter)
          ? (Array.isArray(this.form.params[changedCode]) ? this.form.params[changedCode] : [this.form.params[changedCode]].filter(Boolean))
          : (Array.isArray(this.form.params[changedCode]) ? this.form.params[changedCode][0] || '' : this.form.params[changedCode])
        const value = this.form.params[changedCode]
        if (Array.isArray(value) && value.includes(ALL_OPTION_VALUE) && value.length > 1) {
          this.form.params[changedCode] = [ALL_OPTION_VALUE]
        }
      }
      await Promise.all(this.filters
        .filter(item => this.cascadeParentCode(item) === changedCode)
        .map(item => this.loadDimOptionsForFilter(item)))
      this.resetDataComponentPages()
      if (filter?.componentType === 'DIMENSION_SELECTOR' && this.resultView === 'LAYOUT') {
        await this.runLayoutQuery()
      }
    },
    async downloadCsv() {
      if (!this.form.templateCode) {
        ElMessage.warning('请选择报表模板')
        return
      }
      if (!this.validateParams()) {
        return
      }
      this.exporting = true
      try {
        if (this.layoutComponents.length && !this.layoutNeedsDetailRows()) {
          ElMessage.warning('当前布局未配置明细表格，暂无可导出的明细数据')
          return
        }
        const tableComponent = this.flatComponents(this.layoutComponents).find(component => component.type === 'TABLE')
        const blob = await exportReportCsv({
          ...this.buildQueryPayload('DETAIL'),
          componentId: tableComponent?.id
        })
        const fileBlob = blob instanceof Blob ? blob : new Blob([blob], { type: 'text/csv;charset=utf-8' })
        const url = window.URL.createObjectURL(fileBlob)
        const link = document.createElement('a')
        const templateCode = this.form.templateCode || 'report'
        link.href = url
        link.download = `${templateCode}_${Date.now()}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)
        ElMessage.success('CSV导出已开始')
      } catch (e) {
        ElMessage.error(e.message || 'CSV导出失败')
      } finally {
        this.exporting = false
      }
    },
    exportRuntimeTable(component) {
      this.exportTableAsExcel(
        this.runtimeVisibleTableColumns(component).map(column => ({
          fieldName: column.fieldName,
          label: column.columnLabel || this.runtimeFieldLabel(column.fieldName),
          formatPattern: column.formatPattern || 'RAW'
        })),
        this.runtimeTableRows(component),
        component?.title || '明细表格'
      )
    },
    exportRuntimeAnalysis(component) {
      this.exportTableAsExcel(
        this.runtimeVisibleAnalysisFields(component).map(field => ({
          fieldName: field.fieldName,
          label: field.fieldLabel || field.fieldName,
          formatPattern: field.formatPattern || 'RAW'
        })),
        this.analysisRows(component),
        component?.title || '分析表格'
      )
    },
    exportRuntimeFallback() {
      this.exportTableAsExcel(
        this.runtimeVisibleFallbackColumns().map(column => ({
          fieldName: column.fieldName,
          label: column.fieldLabel || column.fieldName,
          formatPattern: column.formatPattern || 'RAW'
        })),
        this.rows,
        this.currentTemplateName || '明细数据'
      )
    },
    exportAnalysisDrill() {
      this.exportTableAsExcel(
        this.runtimeVisibleAnalysisDrillFields().map(field => ({
          fieldName: field.fieldName,
          label: field.fieldLabel || field.columnLabel || field.fieldName,
          formatPattern: this.analysisDrillFormatPattern(field, '')
        })),
        this.analysisDrill.rows,
        this.analysisDrillTitle || '下钻明细'
      )
    },
    exportTableAsExcel(columns, rows, filename) {
      const visibleColumns = (columns || []).filter(column => column.fieldName)
      if (!visibleColumns.length) {
        ElMessage.warning('当前表格没有可导出的列')
        return
      }
      const dataRows = Array.isArray(rows) ? rows : []
      if (!dataRows.length) {
        ElMessage.warning('当前表格没有可导出的数据')
        return
      }
      const escapeHtml = value => String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
      const header = visibleColumns.map(column => `<th>${escapeHtml(column.label || column.fieldName)}</th>`).join('')
      const body = dataRows.map(row => `<tr>${visibleColumns.map(column => {
        const value = this.formatDisplayValue(row[column.fieldName], column.formatPattern)
        return `<td>${escapeHtml(value)}</td>`
      }).join('')}</tr>`).join('')
      const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><table border="1"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table></body></html>`
      const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${this.safeExportFileName(filename)}_${Date.now()}.xls`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
      ElMessage.success('Excel导出已开始')
    },
    safeExportFileName(value) {
      return String(value || 'report')
        .replace(/[\\/:*?"<>|\r\n]/g, '_')
        .trim() || 'report'
    },
    parseLayoutConfig(layoutConfig) {
      if (!layoutConfig) {
        return { components: [], filterLayout: [], paddingTop: 0, paddingBottom: 0, filterMarginTop: 0, filterMarginBottom: 14, resultMarginTop: 0, resultMarginBottom: 0, queryPanel: this.normalizeQueryPanelConfig() }
      }
      try {
        const parsed = typeof layoutConfig === 'string' ? JSON.parse(layoutConfig) : layoutConfig
        const layoutVersion = Number(parsed?.layoutVersion ?? parsed?.version) || 0
        return {
          components: this.normalizePixelLayoutComponents(Array.isArray(parsed?.components)
            ? parsed.components.map(component => this.normalizeComponent(component)).filter(component => component.type !== 'UNKNOWN')
            : [], null, layoutVersion),
          filterLayout: Array.isArray(parsed?.filterLayout) ? parsed.filterLayout : [],
          paddingTop: this.safeLayoutPadding(parsed?.paddingTop ?? parsed?.resultPaddingTop),
          paddingBottom: this.safeLayoutPadding(parsed?.paddingBottom ?? parsed?.resultPaddingBottom),
          filterMarginTop: this.safeSectionMargin(parsed?.filterMarginTop),
          filterMarginBottom: this.safeSectionMargin(parsed?.filterMarginBottom, 14),
          resultMarginTop: this.safeSectionMargin(parsed?.resultMarginTop),
          resultMarginBottom: this.safeSectionMargin(parsed?.resultMarginBottom),
          queryPanel: this.normalizeQueryPanelConfig(parsed?.queryPanel),
          layoutVersion
        }
      } catch (e) {
        console.warn('Report layout config parse failed:', e, layoutConfig)
        ElMessage.warning('报表布局配置解析失败，将使用通用表格展示')
        return { components: [], filterLayout: [], paddingTop: 0, paddingBottom: 0, filterMarginTop: 0, filterMarginBottom: 14, resultMarginTop: 0, resultMarginBottom: 0, queryPanel: this.normalizeQueryPanelConfig() }
      }
    },
    normalizeQueryPanelConfig(config = {}) {
      return {
        showDefaultQueryButton: config?.showDefaultQueryButton !== false
      }
    },
    parseLayout(layoutConfig) {
      return this.parseLayoutConfig(layoutConfig).components
    },
    applyAnalysisViewMetricConfig() {
      this.layoutComponents
        .filter(component => component.type === 'ANALYSIS_TABLE')
        .forEach(component => {
          const view = this.analysisView(component.analysisCode)
          const viewMetrics = Array.isArray(view?.metrics) ? view.metrics : []
          if (!viewMetrics.length) {
            return
          }
          const layoutMetrics = Array.isArray(component.metrics) ? component.metrics : []
          component.metricCodes = viewMetrics.map(metric => metric.metricCode).filter(Boolean)
          component.metrics = viewMetrics.map((viewMetric, index) => {
            const layoutMetric = layoutMetrics[index] || layoutMetrics.find(metric =>
              metric.metricCode === viewMetric.metricCode ||
              metric.fieldName === viewMetric.fieldName ||
              metric.fieldName === viewMetric.metricCode
            ) || {}
            return {
              ...layoutMetric,
              uid: layoutMetric.uid || `analysis_metric_${index}`,
              metricCode: viewMetric.metricCode,
              fieldName: viewMetric.fieldName || layoutMetric.fieldName || '',
              label: layoutMetric.label || viewMetric.metricLabel || viewMetric.metricCode,
              metricLabel: viewMetric.metricLabel,
              metricType: viewMetric.metricType,
              drillEnabled: Number(viewMetric.drillEnabled) === 1 ? 1 : Number(layoutMetric.drillEnabled) === 1 ? 1 : 0,
              drillDatasetCode: layoutMetric.drillDatasetCode || viewMetric.drillDatasetCode || '',
              drillColumns: this.normalizeDrillColumns(layoutMetric.drillColumns || viewMetric.drillColumns || [])
            }
          })
        })
    },
    syncAnalysisStatePageSizes() {
      this.layoutComponents
        .filter(component => component.type === 'ANALYSIS_TABLE' && component.analysisCode)
        .forEach(component => {
          const state = this.analysisState[component.analysisCode]
          if (!state) {
            return
          }
          state.pageNum = 1
          state.pageSize = this.safeAnalysisPageSize(component, component.pageSize || state.pageSize)
        })
    },
    normalizeComponent(component) {
      const normalized = {
        ...component,
        type: this.normalizeComponentType(component)
      }
      normalized.marginTop = this.safeComponentMargin(normalized.marginTop)
      normalized.marginBottom = this.safeComponentMargin(normalized.marginBottom)
      if (normalized.type === 'DIMENSION_SELECTOR') {
        normalized.analysisCodes = Array.isArray(normalized.analysisCodes) ? normalized.analysisCodes : []
        normalized.style = this.normalizeDimensionSelectorDisplayStyle(normalized.style, 'BUTTON')
      }
      if (normalized.type === 'ANALYSIS_TABLE') {
        delete normalized.topN
        normalized.pageSize = this.safeAnalysisPageSize(normalized, normalized.pageSize)
        normalized.showTotal = true
        normalized.defaultSort = normalized.defaultSort || {}
        delete normalized.dimensionDrillColumns
        normalized.metrics = Array.isArray(normalized.metrics)
          ? normalized.metrics.map((metric, index) => ({
            ...metric,
            uid: metric.uid || `analysis_metric_${index}`,
            drillEnabled: Number(metric.drillEnabled) === 1 ? 1 : 0,
            drillDatasetCode: metric.drillDatasetCode || '',
            drillColumns: this.normalizeDrillColumns(metric.drillColumns || [])
          }))
          : []
      }
      if (this.isChart(normalized)) {
        normalized.dimensionFields = this.normalizeChartDimensionFields(normalized)
        normalized.metrics = this.normalizeChartMetricItems(normalized)
        if (normalized.type === 'PIE_CHART') {
          normalized.dimensionFields = normalized.dimensionFields.slice(0, 1)
          normalized.metrics = normalized.metrics.slice(0, 1)
        }
        normalized.dimensionAliases = this.normalizeChartDimensionAliases(normalized)
        normalized.metricGroups = []
        normalized.metricFields = this.normalizeChartMetricFields(normalized)
        normalized.dimensionField = normalized.dimensionFields[0] || ''
        normalized.fieldName = normalized.metricFields[0] || ''
      }
      if (normalized.type === 'METRIC_CARD') {
        const metric = this.normalizeMetricCardItem(normalized)
        normalized.fieldName = metric.fieldName || ''
        normalized.aggregate = metric.aggregate || normalized.aggregate || 'SUM'
        normalized.label = metric.label || ''
        normalized.metricCode = normalized.metricCode || this.metricCardCode(normalized)
        normalized.iconName = normalized.iconName || 'metric'
        delete normalized.metrics
        delete normalized.metricCodes
        delete normalized.metricGroups
        delete normalized.metricFields
        delete normalized.metricCardChartType
        delete normalized.chartType
      }
      if (normalized.type === 'QUERY_FILTERS') {
        normalized.title = normalized.title || '查询条件'
        normalized.iconName = normalized.iconName || 'filter'
      }
      if (this.isQueryControlComponent(normalized)) {
        normalized.title = normalized.title || this.queryControlName(normalized.type)
        normalized.iconName = normalized.iconName || this.queryControlIconName(normalized.type)
        normalized.filterCode = normalized.filterCode || ''
        normalized.h = 2
        normalized.w = Math.max(3, Math.min(Number(normalized.w) || 3, 12))
      }
      if (normalized.type === 'PANEL') {
        normalized.title = normalized.title || '面板'
        normalized.iconName = normalized.iconName || 'dataBoard'
        normalized.showHeader = normalized.showHeader !== false
        normalized.panelStyle = ['plain', 'emphasis', 'divider'].includes(normalized.panelStyle) ? normalized.panelStyle : 'plain'
        normalized.padding = this.safePanelPadding(normalized.padding)
        normalized.gridRowHeight = this.safePanelGridRowHeight(normalized.gridRowHeight)
        normalized.gridRowGap = this.safePanelGridGap(normalized.gridRowGap)
        normalized.gridColumnGap = this.safePanelGridGap(normalized.gridColumnGap)
        normalized.heightMode = ['AUTO', 'FIXED'].includes(normalized.heightMode) ? normalized.heightMode : 'AUTO'
        normalized.placeholder = normalized.placeholder || ''
        normalized.children = Array.isArray(normalized.children)
          ? normalized.children.map(child => this.normalizeComponent(child)).filter(child => child.type !== 'UNKNOWN' && child.type !== 'PANEL')
          : []
        normalized.panelPurpose = this.normalizePanelPurpose(normalized)
        if (normalized.panelPurpose === 'QUERY_FORM') {
          normalized.children = this.normalizeQueryFormPanelChildren(normalized.children)
        }
        if (normalized.heightMode !== 'FIXED') {
          normalized.h = this.panelAutoHeight(normalized)
        }
      }
      if (normalized.type === 'BUTTON') {
        normalized.text = normalized.text || normalized.title || '查询'
        normalized.title = normalized.title || normalized.text
        normalized.iconName = normalized.iconName || 'search'
        normalized.buttonType = ['primary', 'default', 'success', 'warning', 'danger'].includes(normalized.buttonType) ? normalized.buttonType : 'primary'
        normalized.buttonSize = ['large', 'default', 'small'].includes(normalized.buttonSize) ? normalized.buttonSize : 'default'
        normalized.align = ['left', 'center', 'right'].includes(normalized.align) ? normalized.align : 'right'
        normalized.actionCode = ['QUERY', 'RESET'].includes(normalized.actionCode) ? normalized.actionCode : 'QUERY'
        normalized.payload = {
          ...(normalized.payload || {}),
          queryMode: 'DETAIL'
        }
      }
      return normalized
    },
    normalizeComponentType(component) {
      const type = String(component?.type || '').toUpperCase()
      if (['BAR_CHART', 'LINE_CHART', 'PIE_CHART', 'METRIC_CARD', 'TABLE', 'TEXT', 'DIMENSION_SELECTOR', 'ANALYSIS_TABLE', 'QUERY_FILTERS', 'QUERY_CONDITION', 'QUERY_INPUT', 'QUERY_SELECT', 'QUERY_TREE_SELECT', 'QUERY_DATE', 'QUERY_DATE_RANGE', 'PANEL', 'BUTTON'].includes(type)) {
        if (type !== 'METRIC_CARD') {
          return type
        }
        const text = `${component?.id || ''} ${component?.title || ''}`.toLowerCase()
        const hasChartConfig = Boolean(
          component?.dimensionField ||
          (Array.isArray(component?.dimensionFields) && component.dimensionFields.length) ||
          (Array.isArray(component?.dimensionCodes) && component.dimensionCodes.length) ||
          (Array.isArray(component?.metricGroups) && component.metricGroups.length)
        )
        if (text.includes('pie_chart') || text.includes('饼') || text.includes('占比')) {
          return 'PIE_CHART'
        }
        if (text.includes('bar_chart') || text.includes('柱状') || text.includes('柱形')) {
          return 'BAR_CHART'
        }
        if (text.includes('line_chart') || text.includes('折线') || text.includes('趋势')) {
          return 'LINE_CHART'
        }
        if (hasChartConfig) {
          return 'BAR_CHART'
        }
      }
      return type || 'METRIC_CARD'
    },
    applyFilterLayout(filters, filterLayout = []) {
      const layoutByCode = new Map(filterLayout.map(item => [item.filterCode || item.fieldName, item]))
      return (filters || []).map((filter, index) => {
        const layout = layoutByCode.get(filter.filterCode || filter.fieldName) || {}
        return {
          ...filter,
          w: layout.w || 3,
          sortNo: layout.sortNo ?? filter.sortNo ?? index
        }
      }).sort((a, b) => (a.sortNo || 0) - (b.sortNo || 0))
    },
    filterRuntimeStyle(filter) {
      const width = Math.max(3, Math.min(Number(filter.w) || 3, 12))
      return { gridColumn: `span ${width}` }
    },
    safeLayoutPadding(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 0
      }
      return Math.max(0, Math.min(Math.floor(number), 96))
    },
    safeSectionMargin(value, fallback = 0) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return fallback
      }
      return Math.max(0, Math.min(Math.floor(number), 96))
    },
    safeComponentMargin(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 0
      }
      return Math.max(0, Math.min(Math.floor(number), 96))
    },
    querySectionStyle() {
      return {
        marginTop: `${this.safeSectionMargin(this.filterSectionMarginTop)}px`,
        marginBottom: `${this.safeSectionMargin(this.filterSectionMarginBottom, 14)}px`
      }
    },
    resultSectionStyle() {
      return {
        marginTop: `${this.safeSectionMargin(this.resultSectionMarginTop)}px`,
        marginBottom: `${this.safeSectionMargin(this.resultSectionMarginBottom)}px`
      }
    },
    runtimeGridStyle() {
      return {
        gap: '0 12px',
        gridAutoRows: '1px',
        paddingTop: `${this.safeLayoutPadding(this.layoutPaddingTop)}px`,
        paddingBottom: `${this.safeLayoutPadding(this.layoutPaddingBottom)}px`
      }
    },
    runtimeComponentStyle(component) {
      const width = Math.max(2, Math.min(Number(component.w) || 4, 12))
      const heightPx = this.componentHeightPx(component)
      const marginTop = this.safeComponentMargin(component.marginTop)
      const marginBottom = this.safeComponentMargin(component.marginBottom)
      const x = Math.max(0, Math.min(Number(component.x) || 0, 12 - width))
      const yPx = this.componentYPx(component)
      const height = Math.max(24, heightPx - marginTop - marginBottom)
      return {
        gridColumn: `${x + 1} / span ${width}`,
        gridRow: `${yPx + 1} / span ${heightPx}`,
        height: `${height}px`,
        marginTop: `${marginTop}px`,
        marginBottom: `${marginBottom}px`
      }
    },
    panelChildren(component) {
      return Array.isArray(component?.children) ? component.children : []
    },
    flatComponents(components = this.layoutComponents) {
      return (components || []).flatMap(component => [
        component,
        ...this.flatComponents(component?.children || [])
      ])
    },
    findComponentById(id, components = this.layoutComponents) {
      if (!id) {
        return null
      }
      for (const component of components || []) {
        if (component.id === id) {
          return component
        }
        const child = this.findComponentById(id, component.children || [])
        if (child) {
          return child
        }
      }
      return null
    },
    findParentPanel(id, components = this.layoutComponents) {
      if (!id) {
        return null
      }
      for (const component of components || []) {
        if (component.type === 'PANEL' && (component.children || []).some(child => child.id === id)) {
          return component
        }
        const nested = this.findParentPanel(id, component.children || [])
        if (nested) {
          return nested
        }
      }
      return null
    },
    panelChildStyle(component, parentPanel = null) {
      const width = Math.max(1, Math.min(Number(component.w) || 4, 12))
      const x = Math.max(0, Math.min(Number(component.x) || 0, 12 - width))
      const marginTop = this.safeComponentMargin(component.marginTop)
      const marginBottom = this.safeComponentMargin(component.marginBottom)
      const heightPx = this.componentHeightPx(component, parentPanel)
      const yPx = this.componentYPx(component, parentPanel)
      const height = Math.max(24, heightPx - marginTop - marginBottom)
      return {
        gridColumn: `${x + 1} / span ${width}`,
        gridRow: `${yPx + 1} / span ${heightPx}`,
        height: `${height}px`,
        minHeight: `${height}px`,
        marginTop: `${marginTop}px`,
        marginBottom: `${marginBottom}px`
      }
    },
    defaultComponentHeight(component) {
      if (component?.type === 'PANEL') {
        return this.panelAutoHeight(component)
      }
      if (component?.type === 'QUERY_FILTERS') {
        return 2
      }
      if (this.isQueryControlComponent(component)) {
        return 2
      }
      if (component?.type === 'TABLE') {
        return 8
      }
      if (component?.type === 'ANALYSIS_TABLE') {
        return 5
      }
      if (component?.type === 'DIMENSION_SELECTOR') {
        return 2
      }
      if (component?.type === 'BUTTON') {
        return 1
      }
      return 3
    },
    defaultComponentHeightPx(component) {
      return ['TABLE', 'ANALYSIS_TABLE', 'BAR_CHART', 'LINE_CHART', 'PIE_CHART'].includes(component?.type) ? 360 : null
    },
    panelComponentMinRowHeight(component) {
      if (component?.type === 'BUTTON' || this.isQueryControlComponent(component)) {
        return 1
      }
      if (component?.type === 'TABLE' || component?.type === 'ANALYSIS_TABLE') {
        return 2
      }
      return 1
    },
    panelComponentRowHeight(component, parentPanel = null) {
      if (this.isQueryFormPanel(parentPanel)) {
        return this.queryFormChildRowHeight(component)
      }
      return Math.max(this.panelComponentMinRowHeight(component), Number(component?.h) || this.defaultComponentHeight(component))
    },
    safeComponentHeightPx(value, fallback = 132) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return fallback
      }
      return Math.max(24, Math.min(Math.round(number), 4000))
    },
    snapPixel(value, step = 8) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 0
      }
      return Math.max(0, Math.round(number / step) * step)
    },
    layoutSnapStep(parentPanel = null) {
      if (parentPanel) {
        return Math.max(1, this.panelGridMetrics(parentPanel).rowHeight)
      }
      return 4
    },
    componentMinHeightPx(component, parentPanel = null) {
      if (this.isQueryFormPanel(parentPanel) && (this.isQueryControlComponent(component) || component?.type === 'BUTTON')) {
        return 58
      }
      if (component?.type === 'BUTTON') {
        return 40
      }
      if (this.isQueryControlComponent(component)) {
        return parentPanel ? 58 : 88
      }
      if (component?.type === 'TABLE') {
        return parentPanel ? 120 : 220
      }
      if (component?.type === 'ANALYSIS_TABLE') {
        return parentPanel ? 120 : 180
      }
      if (component?.type === 'DIMENSION_SELECTOR') {
        return 88
      }
      if (component?.type === 'PANEL') {
        return 132
      }
      return 44
    },
    legacyComponentHeightPx(component, parentPanel = null) {
      const margin = this.safeComponentMargin(component?.marginTop) + this.safeComponentMargin(component?.marginBottom)
      const defaultHeightPx = this.defaultComponentHeightPx(component)
      if (defaultHeightPx) {
        return Math.max(this.componentMinHeightPx(component, parentPanel), defaultHeightPx - margin)
      }
      if (parentPanel) {
        const metrics = this.panelGridMetrics(parentPanel)
        const rows = this.isQueryFormPanel(parentPanel)
          ? this.queryFormChildRowHeight(component)
          : this.panelComponentRowHeight(component, parentPanel)
        return Math.max(this.componentMinHeightPx(component, parentPanel), rows * metrics.rowHeight - margin)
      }
      const rows = this.componentRowHeight(component, this.defaultComponentHeight(component))
      return Math.max(this.componentMinHeightPx(component), rows * 44 - margin)
    },
    componentHeightPx(component, parentPanel = null) {
      if (component?.type === 'PANEL' && component.heightMode !== 'FIXED') {
        return this.panelAutoHeightPx(component)
      }
      const fallback = this.legacyComponentHeightPx(component, parentPanel)
      return Math.max(this.componentMinHeightPx(component, parentPanel), this.safeComponentHeightPx(component?.heightPx, fallback))
    },
    componentYPx(component, parentPanel = null) {
      const number = Number(component?.yPx)
      if (Number.isFinite(number)) {
        return Math.max(0, Math.round(number))
      }
      if (parentPanel) {
        const metrics = this.panelGridMetrics(parentPanel)
        return Math.max(0, (Number(component?.y) || 0) * (metrics.rowHeight + metrics.rowGap))
      }
      return Math.max(0, (Number(component?.y) || 0) * 44)
    },
    syncLegacyRowFields(component, parentPanel = null) {
      if (!component) {
        return component
      }
      const unit = parentPanel ? this.panelGridMetrics(parentPanel).rowHeight : 44
      component.y = Math.max(0, Math.round(this.componentYPx(component, parentPanel) / unit))
      component.h = Math.max(1, Math.ceil(this.componentHeightPx(component, parentPanel) / unit))
      return component
    },
    normalizePixelLayoutComponents(components = [], parentPanel = null, layoutVersion = 0) {
      return (components || []).map(component => {
        const next = { ...component }
        const isPixelLayout = Number(layoutVersion) >= 2 && Number.isFinite(Number(next.yPx)) && Number.isFinite(Number(next.heightPx))
        const legacyY = this.componentYPx({ ...next, yPx: undefined }, parentPanel)
        const legacyHeight = this.legacyComponentHeightPx({ ...next, heightPx: undefined }, parentPanel)
        if (parentPanel) {
          next.marginTop = 0
        }
        next.yPx = this.snapPixel(isPixelLayout ? Number(next.yPx) : legacyY, this.layoutSnapStep(parentPanel))
        next.heightPx = this.safeComponentHeightPx(isPixelLayout ? next.heightPx : legacyHeight, legacyHeight)
        if (parentPanel && this.isQueryFormPanel(parentPanel) && (this.isQueryControlComponent(next) || next.type === 'BUTTON')) {
          next.heightPx = this.componentMinHeightPx(next, parentPanel)
        }
        if (next.type === 'PANEL') {
          next.children = this.normalizePixelLayoutComponents(next.children || [], next, layoutVersion)
          if (next.heightMode !== 'FIXED') {
            next.heightPx = this.panelAutoHeightPx(next)
          }
        }
        this.syncLegacyRowFields(next, parentPanel)
        return next
      })
    },
    componentRowHeight(component, fallback = 3) {
      if (component?.type === 'PANEL' && component.heightMode !== 'FIXED') {
        return this.panelAutoHeight(component)
      }
      const minHeight = component?.type === 'BUTTON' ? 1 : this.isQueryControlComponent(component) ? 2 : 1
      return Math.max(minHeight, Number(component?.h) || fallback)
    },
    panelAutoHeight(component) {
      if (this.isQueryFormPanel(component)) {
        return this.queryFormPanelAutoHeight(component)
      }
      const children = this.panelChildren(component)
      if (!children.length) {
        return Math.max(3, Number(component?.h) || 3)
      }
      const childBottom = children.reduce((max, child) => {
        const y = Math.max(0, Number(child.y) || 0)
        const h = this.panelComponentRowHeight(child, component)
        return Math.max(max, y + h)
      }, 0)
      const metrics = this.panelGridMetrics(component)
      const gridRows = Math.max(1, childBottom)
      const gridGap = gridRows > 1 ? (gridRows - 1) * metrics.rowGap : 0
      const gridHeight = gridRows * metrics.rowHeight + gridGap
      const headerHeight = component?.showHeader === false ? 0 : 38
      const paddingHeight = this.safePanelPadding(component?.padding) * 2
      return Math.max(3, Math.ceil((gridHeight + headerHeight + paddingHeight + this.panelShellHeightOffset(component)) / 44))
    },
    panelAutoHeightPx(component) {
      if (!component || component.type !== 'PANEL') {
        return 132
      }
      const children = this.panelChildren(component)
      const minHeight = this.componentMinHeightPx(component)
      if (!children.length) {
        return Math.max(132, minHeight)
      }
      const childBottom = children.reduce((max, child) => {
        const margin = this.safeComponentMargin(child.marginTop) + this.safeComponentMargin(child.marginBottom)
        return Math.max(max, this.componentYPx(child, component) + this.componentHeightPx(child, component) + margin)
      }, 0)
      const headerHeight = component.showHeader === false ? 0 : 38
      const bodyPadding = 24
      const panelPadding = this.safePanelPadding(component.padding) * 2
      const borderAllowance = 4
      return Math.max(132, minHeight, headerHeight + bodyPadding + panelPadding + childBottom + borderAllowance)
    },
    queryFormChildRowHeight(component) {
      if (component?.type === 'BUTTON' || this.isQueryControlComponent(component)) {
        return 1
      }
      return this.componentRowHeight(component, this.defaultComponentHeight(component))
    },
    queryFormPanelAutoHeight(component) {
      const children = this.panelChildren(component)
      if (!children.length) {
        return Math.max(3, Number(component?.h) || 3)
      }
      const childBottom = children.reduce((max, child) => {
        const y = Math.max(0, Number(child.y) || 0)
        const h = this.queryFormChildRowHeight(child)
        return Math.max(max, y + h)
      }, 0)
      const gridRows = Math.max(1, childBottom)
      const gridGap = gridRows > 1 ? (gridRows - 1) * 10 : 0
      const gridHeight = gridRows * this.panelGridMetrics(component).rowHeight + gridGap
      const headerHeight = component?.showHeader === false ? 0 : 34
      const paddingHeight = this.safePanelPadding(component?.padding) * 2
      return Math.max(3, Math.ceil((gridHeight + headerHeight + paddingHeight + this.panelShellHeightOffset(component)) / 44))
    },
    panelShellHeightOffset(component) {
      if (!component || component.type !== 'PANEL') {
        return 0
      }
      const componentHeadHeight = component.showHeader === false ? 0 : 38
      const componentBodyPadding = 0
      const workspaceMargin = 24
      const borderAllowance = 4
      return componentHeadHeight + componentBodyPadding + workspaceMargin + borderAllowance
    },
    safePanelPadding(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 12
      }
      return Math.max(0, Math.min(Math.floor(number), 48))
    },
    safePanelGridRowHeight(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 22
      }
      return Math.max(22, Math.min(Math.floor(number), 80))
    },
    safePanelGridGap(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 8
      }
      return Math.max(0, Math.min(Math.floor(number), 32))
    },
    panelGridMetrics(panel) {
      if (this.isQueryFormPanel(panel)) {
        return { rowHeight: 58, rowGap: 10, columnGap: 14 }
      }
      return {
        rowHeight: this.safePanelGridRowHeight(panel?.gridRowHeight),
        rowGap: this.safePanelGridGap(panel?.gridRowGap),
        columnGap: this.safePanelGridGap(panel?.gridColumnGap)
      }
    },
    panelWorkspaceStyle(panel) {
      return {
        padding: `${this.safePanelPadding(panel?.padding)}px`
      }
    },
    panelGridStyle(panel) {
      const metrics = this.panelGridMetrics(panel)
      return {
        gridAutoRows: '1px',
        gap: `0 ${metrics.columnGap}px`
      }
    },
    normalizePanelPurpose(panel) {
      const purpose = String(panel?.panelPurpose || '').toUpperCase()
      const children = Array.isArray(panel?.children) ? panel.children : []
      const title = String(panel?.title || '')
      const hasQueryControl = children.some(child => this.isQueryControlComponent(child))
      const hasQueryAction = children.some(child => child?.type === 'BUTTON' && ['QUERY', 'RESET'].includes(child.actionCode))
      if (purpose === 'QUERY_FORM' || (hasQueryControl && (hasQueryAction || title.includes('查询')))) {
        return 'QUERY_FORM'
      }
      if (purpose === 'NORMAL') {
        return 'NORMAL'
      }
      return 'NORMAL'
    },
    isQueryFormPanel(panel) {
      return panel?.type === 'PANEL' && this.normalizePanelPurpose(panel) === 'QUERY_FORM'
    },
    normalizeQueryFormPanels(components = []) {
      return (components || []).map(component => {
        const next = { ...component }
        if (next.type === 'PANEL') {
          next.panelPurpose = this.normalizePanelPurpose(next)
          next.children = this.normalizeQueryFormPanels(next.children || [])
          if (next.panelPurpose === 'QUERY_FORM') {
            next.children = this.normalizeQueryFormPanelChildren(next.children)
          }
          if (next.heightMode !== 'FIXED') {
            next.h = this.panelAutoHeight(next)
            next.heightPx = this.panelAutoHeightPx(next)
          }
        }
        return next
      })
    },
    normalizeQueryFormPanelChildren(children = []) {
      return (children || []).map(child => {
        const next = { ...child }
        if (this.isQueryControlComponent(next)) {
          const width = Number(next.w)
          next.h = 1
          next.w = Math.max(3, Math.min(width || 3, 12))
        } else if (next.type === 'BUTTON') {
          next.h = 1
          next.w = Math.max(1, Math.min(Number(next.w) || 2, 3))
          next.align = next.align || 'right'
        }
        const width = Math.max(this.isQueryControlComponent(next) ? 3 : 1, Math.min(Number(next.w) || (this.isQueryControlComponent(next) ? 3 : 4), 12))
        next.w = width
        next.h = this.queryFormChildRowHeight(next)
        next.x = Math.max(0, Math.min(Number(next.x) || 0, 12 - width))
        next.yPx = this.snapPixel(
          next.yPx ?? (Number(next.y) || 0) * this.panelGridMetrics({ type: 'PANEL', panelPurpose: 'QUERY_FORM' }).rowHeight,
          this.panelGridMetrics({ type: 'PANEL', panelPurpose: 'QUERY_FORM' }).rowHeight
        )
        next.heightPx = this.componentHeightPx(next, { type: 'PANEL', panelPurpose: 'QUERY_FORM' })
        next.y = Math.max(0, Math.round(next.yPx / this.panelGridMetrics({ type: 'PANEL', panelPurpose: 'QUERY_FORM' }).rowHeight))
        return next
      })
    },
    isQueryControlType(type) {
      return ['QUERY_CONDITION', 'QUERY_INPUT', 'QUERY_SELECT', 'QUERY_TREE_SELECT', 'QUERY_DATE', 'QUERY_DATE_RANGE'].includes(type)
    },
    isQueryControlComponent(component) {
      return this.isQueryControlType(component?.type)
    },
    queryControlName(type) {
      const names = {
        QUERY_CONDITION: '查询条件',
        QUERY_INPUT: '文本框',
        QUERY_SELECT: '下拉列表',
        QUERY_TREE_SELECT: '树形选择',
        QUERY_DATE: '日期',
        QUERY_DATE_RANGE: '日期范围'
      }
      return names[type] || '查询条件'
    },
    queryControlIconName(type) {
      const icons = {
        QUERY_CONDITION: 'filter',
        QUERY_INPUT: 'edit',
        QUERY_SELECT: 'filter',
        QUERY_TREE_SELECT: 'share',
        QUERY_DATE: 'calendar',
        QUERY_DATE_RANGE: 'calendar'
      }
      return icons[type] || 'filter'
    },
    queryControlFilter(component) {
      if (!component?.filterCode) {
        return null
      }
      return this.filters.find(filter => (filter.filterCode || filter.fieldName) === component.filterCode) || null
    },
    buttonAlign(value) {
      const alignMap = {
        left: 'flex-start',
        center: 'center',
        right: 'flex-end'
      }
      return alignMap[value] || alignMap.right
    },
    chartCanvasStyle(component) {
      const parentPanel = this.findParentPanel(component?.id)
      const componentHeight = this.componentHeightPx(component, parentPanel)
      const margin = this.safeComponentMargin(component?.marginTop) + this.safeComponentMargin(component?.marginBottom)
      const minHeight = Math.max(120, componentHeight - 72 - margin)
      return {
        minHeight: `${minHeight}px`,
        height: `${minHeight}px`
      }
    },
    runtimeTableMaxHeight(component) {
      const parentPanel = this.findParentPanel(component?.id)
      const inPanel = Boolean(parentPanel)
      const componentHeight = this.componentHeightPx(component, parentPanel)
      const margin = this.safeComponentMargin(component?.marginTop) + this.safeComponentMargin(component?.marginBottom)
      const isAnalysisTable = component?.type === 'ANALYSIS_TABLE'
      const reservedHeight = inPanel ? (isAnalysisTable ? 132 : 190) : 118
      const minHeight = inPanel ? (isAnalysisTable ? 80 : 56) : 96
      return Math.max(minHeight, componentHeight - reservedHeight - margin)
    },
    runtimeTableHeight(component) {
      return this.runtimeTableMaxHeight(component)
    },
    runtimeTableScrollStyle(component) {
      const height = this.runtimeTableHeight(component)
      return {
        height: `${height}px`,
        minHeight: `${height}px`
      }
    },
    componentName(type) {
      const names = {
        METRIC_CARD: '指标卡',
        TABLE: '明细表格',
        BAR_CHART: '柱状图',
        LINE_CHART: '趋势图',
        PIE_CHART: '占比图',
        QUERY_FILTERS: '查询条件',
        QUERY_CONDITION: '查询条件',
        QUERY_INPUT: '文本框',
        QUERY_SELECT: '下拉列表',
        QUERY_TREE_SELECT: '树形选择',
        QUERY_DATE: '日期',
        QUERY_DATE_RANGE: '日期范围',
        PANEL: '面板',
        BUTTON: '按钮',
        DIMENSION_SELECTOR: '维度选择',
        TREE_SELECT: '树形选择',
        ANALYSIS_TABLE: '分析表格',
        TEXT: '说明文本'
      }
      return names[type] || '报表组件'
    },
    iconComponentByName(iconName) {
      const iconMap = {
        home: 'House',
        user: 'User',
        setting: 'Setting',
        search: 'Search',
        bell: 'Bell',
        message: 'Message',
        phone: 'Phone',
        more: 'More',
        edit: 'Edit',
        delete: 'Delete',
        save: 'DocumentChecked',
        upload: 'Upload',
        download: 'Download',
        refresh: 'Refresh',
        share: 'Share',
        link: 'Link',
        metric: 'Tickets',
        table: 'Grid',
        bar: 'Histogram',
        line: 'TrendCharts',
        pie: 'PieChart',
        dataBoard: 'DataBoard',
        dataLine: 'DataLine',
        analysis: 'DataAnalysis',
        dashboard: 'Odometer',
        panel: 'DataBoard',
        button: 'Pointer',
        success: 'CircleCheck',
        warning: 'Warning',
        error: 'CircleClose',
        info: 'InfoFilled',
        plus: 'Plus',
        minus: 'Minus',
        lock: 'Lock',
        view: 'View'
      }
      return iconMap[iconName] || iconName || 'Tickets'
    },
    componentIcon(component) {
      if (component?.iconName) {
        return this.iconComponentByName(component.iconName)
      }
      if (component?.type === 'METRIC_CARD') {
        return 'Tickets'
      }
      if (component?.type === 'BAR_CHART') {
        return 'Histogram'
      }
      if (component?.type === 'LINE_CHART') {
        return 'TrendCharts'
      }
      if (component?.type === 'PIE_CHART') {
        return 'PieChart'
      }
      if (component?.type === 'QUERY_FILTERS') {
        return 'Filter'
      }
      if (this.isQueryControlComponent(component)) {
        return this.iconComponentByName(this.queryControlIconName(component.type))
      }
      if (component?.type === 'PANEL') {
        return 'DataBoard'
      }
      if (component?.type === 'BUTTON') {
        return 'Pointer'
      }
      return 'DataAnalysis'
    },
    runtimeFieldLabel(fieldName) {
      if (!fieldName) {
        return '未绑定字段'
      }
      const field = [...this.schemaFields, ...this.columns].find(item => item.fieldName === fieldName)
      return field?.fieldLabel || fieldName
    },
    runtimeTableColumns(component) {
      if (Array.isArray(component.columns) && component.columns.length) {
        return component.columns
          .filter(column => column.fieldName)
          .map(column => ({
            fieldName: column.fieldName,
            columnCode: column.columnCode || column.fieldName,
            columnLabel: column.columnLabel || this.runtimeFieldLabel(column.fieldName),
            width: Number(column.width) || 140,
            align: column.align || 'left',
            formatPattern: column.formatPattern || 'RAW',
            visibleFlag: Number(column.visibleFlag) === 0 ? 0 : 1,
            sortNo: Number(column.sortNo) || 0
          }))
      }
      const fields = Array.isArray(component.fields) && component.fields.length
        ? component.fields
        : this.columns.map(item => item.fieldName)
      return fields.map(fieldName => ({
        fieldName,
        columnLabel: this.runtimeFieldLabel(fieldName),
        width: 140,
        align: 'left',
        formatPattern: 'RAW',
        visibleFlag: 1,
        sortNo: 0
      }))
    },
    runtimeVisibleTableColumns(component) {
      return this.runtimeTableColumns(component).filter(column => Number(column.visibleFlag) !== 0)
    },
    runtimeVisibleFallbackColumns() {
      return this.columns.filter(column => Number(column.visibleFlag) !== 0)
    },
    runtimeFallbackColumnWidth(column) {
      const table = this.flatComponents(this.layoutComponents).find(component => component.type === 'TABLE')
      const configured = (table?.columns || []).find(item => item.fieldName === column?.fieldName || item.columnCode === column?.fieldName)
      return Number(configured?.width) || Number(column?.width) || 140
    },
    normalizeDraggedColumnWidth(value) {
      const width = Math.floor(Number(value) || 0)
      if (!Number.isFinite(width) || width <= 0) {
        return 140
      }
      return Math.max(80, Math.min(width, 720))
    },
    onRuntimeTableColumnResize(component, tableColumn, newWidth) {
      const fieldName = tableColumn?.property
      if (!component || !fieldName) {
        return
      }
      const width = this.normalizeDraggedColumnWidth(newWidth)
      component.columns = this.runtimeTableColumns(component).map(column =>
        (column.fieldName === fieldName || column.columnCode === fieldName) ? { ...column, width } : column
      )
      component.fields = component.columns.map(column => column.fieldName).filter(Boolean)
    },
    onRuntimeAnalysisColumnResize(component, tableColumn, newWidth) {
      const field = { fieldName: tableColumn?.property }
      const columnKey = this.analysisColumnKey(component, field)
      if (!component || !columnKey) {
        return
      }
      component.analysisColumnWidths = {
        ...(component.analysisColumnWidths || {}),
        [columnKey]: this.normalizeDraggedColumnWidth(newWidth)
      }
    },
    onRuntimeFallbackColumnResize(tableColumn, newWidth) {
      const fieldName = tableColumn?.property
      const column = this.columns.find(item => item.fieldName === fieldName)
      if (column) {
        column.width = this.normalizeDraggedColumnWidth(newWidth)
      }
    },
    onAnalysisDrillColumnResize(tableColumn, newWidth) {
      const fieldName = tableColumn?.property
      const component = this.analysisDrill.component
      const metric = this.analysisDrillMetric(component)
      const width = this.normalizeDraggedColumnWidth(newWidth)
      const metricColumn = this.metricDrillColumn(metric, fieldName)
      if (metricColumn && metric && component) {
        const drillColumns = this.normalizeDrillColumns(metric.drillColumns).map(column =>
          (column.fieldName === fieldName || column.columnCode === fieldName) ? { ...column, width } : column
        )
        component.metrics = (component.metrics || []).map(item =>
          (item.metricCode === metric.metricCode || item.fieldName === metric.fieldName) ? { ...item, drillColumns } : item
        )
        return
      }
      const field = this.analysisDrill.fields.find(item => item.fieldName === fieldName)
      if (field) {
        field.width = width
      }
    },
    runtimeVisibleAnalysisDrillFields() {
      const metric = this.analysisDrillMetric(this.analysisDrill.component)
      const configured = this.metricVisibleDrillColumns(metric)
      if (!configured.length) {
        return this.analysisDrill.fields.filter(field => Number(field.visibleFlag) !== 0)
      }
      const fieldMap = new Map(this.analysisDrill.fields.map(field => [field.fieldName, field]))
      return configured
        .map(column => {
          const field = fieldMap.get(column.columnCode) || fieldMap.get(column.fieldName)
          return field ? { ...field, ...column, fieldName: column.columnCode || column.fieldName, fieldLabel: column.columnLabel || field.fieldLabel } : null
        })
        .filter(Boolean)
    },
    tableSettingColumn(item = {}) {
      const fieldName = item.fieldName || item.columnCode || ''
      return {
        fieldName,
        columnCode: item.columnCode || fieldName,
        columnLabel: item.columnLabel || item.fieldLabel || this.runtimeFieldLabel(fieldName),
        width: this.normalizeDraggedColumnWidth(item.width || 140),
        visibleFlag: Number(item.visibleFlag) === 0 ? 0 : 1,
        formatPattern: item.formatPattern || 'RAW',
        align: item.align || 'left',
        sortNo: Number(item.sortNo) || 0
      }
    },
    openRuntimeColumnSettings(component) {
      if (component?.type === 'TABLE') {
        this.tableColumnDialog = {
          visible: true,
          title: `${component.title || '明细表格'} - 列设置`,
          subtitle: '选择展示列、调整顺序和列宽',
          scope: 'RUNTIME_TABLE',
          componentId: component.id,
          columns: this.runtimeTableColumns(component).map(column => this.tableSettingColumn(column))
        }
        return
      }
      if (component?.type === 'ANALYSIS_TABLE') {
        const hidden = new Set(Array.isArray(component.analysisHiddenColumns) ? component.analysisHiddenColumns : [])
        this.tableColumnDialog = {
          visible: true,
          title: `${component.title || '分析表格'} - 列设置`,
          subtitle: '仅影响当前查看展示，不改变分析维度查询逻辑',
          scope: 'RUNTIME_ANALYSIS',
          componentId: component.id,
          columns: this.runtimeAnalysisFieldCandidates(component).map(field => this.tableSettingColumn({
            fieldName: field.fieldName,
            columnCode: field.fieldName,
            columnLabel: field.fieldLabel || field.fieldName,
            width: this.analysisColumnWidth(component, field),
            visibleFlag: hidden.has(field.fieldName) ? 0 : 1,
            formatPattern: field.formatPattern || 'RAW'
          }))
        }
      }
    },
    runtimeAnalysisFieldCandidates(component) {
      const fields = this.analysisFields(component)
      const order = Array.isArray(component?.analysisColumnOrder) ? component.analysisColumnOrder : []
      const fieldMap = new Map(fields.map(field => [field.fieldName, field]))
      const ordered = order.map(fieldName => fieldMap.get(fieldName)).filter(Boolean)
      fields.forEach(field => {
        if (!order.includes(field.fieldName)) {
          ordered.push(field)
        }
      })
      return ordered
    },
    openRuntimeFallbackColumnSettings() {
      this.tableColumnDialog = {
        visible: true,
        title: '明细数据 - 列设置',
        subtitle: '调整当前查询结果展示列',
        scope: 'RUNTIME_FALLBACK',
        componentId: '',
        columns: this.columns.map(column => this.tableSettingColumn({
          ...column,
          columnLabel: column.fieldLabel || column.fieldName,
          width: this.runtimeFallbackColumnWidth(column)
        }))
      }
    },
    openAnalysisDrillColumnSettings() {
      const component = this.analysisDrill.component
      const metric = this.analysisDrillMetric(component)
      const configured = this.metricVisibleDrillColumns(metric)
      const source = configured.length ? configured : this.analysisDrill.fields
      this.tableColumnDialog = {
        visible: true,
        title: `${this.analysisDrillTitle} - 列设置`,
        subtitle: '调整当前下钻明细展示列',
        scope: 'RUNTIME_DRILL',
        componentId: component?.id || '',
        columns: source.map(field => this.tableSettingColumn({
          ...field,
          columnCode: field.columnCode || field.fieldName,
          columnLabel: field.columnLabel || field.fieldLabel || field.fieldName,
          width: this.analysisDrillColumnWidth(field),
          visibleFlag: Number(field.visibleFlag) === 0 ? 0 : 1,
          formatPattern: this.analysisDrillFormatPattern(field, '')
        }))
      }
    },
    showAllTableColumns() {
      this.tableColumnDialog.columns.forEach(column => {
        column.visibleFlag = 1
      })
    },
    moveTableColumnSetting(index, offset) {
      const target = index + offset
      const columns = this.tableColumnDialog.columns
      if (target < 0 || target >= columns.length) {
        return
      }
      const [moved] = columns.splice(index, 1)
      columns.splice(target, 0, moved)
    },
    applyTableColumnSettings() {
      const columns = this.tableColumnDialog.columns.map((column, index) => ({
        ...this.tableSettingColumn(column),
        sortNo: index
      }))
      const scope = this.tableColumnDialog.scope
      if (scope === 'RUNTIME_TABLE') {
        const component = this.findComponentById(this.tableColumnDialog.componentId)
        if (component) {
          component.columns = columns
          component.fields = columns.map(column => column.fieldName).filter(Boolean)
        }
      } else if (scope === 'RUNTIME_ANALYSIS') {
        const component = this.findComponentById(this.tableColumnDialog.componentId)
        if (component) {
          component.analysisColumnOrder = columns.map(column => column.fieldName)
          component.analysisHiddenColumns = columns.filter(column => Number(column.visibleFlag) === 0).map(column => column.fieldName)
          component.analysisColumnWidths = {
            ...(component.analysisColumnWidths || {})
          }
          columns.forEach(column => {
            component.analysisColumnWidths[this.analysisColumnKey(component, { fieldName: column.fieldName })] = column.width
          })
        }
      } else if (scope === 'RUNTIME_FALLBACK') {
        this.columns = columns.map(column => ({
          ...(this.columns.find(field => field.fieldName === column.fieldName) || {}),
          fieldName: column.fieldName,
          fieldLabel: column.columnLabel,
          width: column.width,
          visibleFlag: column.visibleFlag
        }))
      } else if (scope === 'RUNTIME_DRILL') {
        const component = this.analysisDrill.component
        const metric = this.analysisDrillMetric(component)
        if (metric && component) {
          const drillColumns = columns.map(column => this.normalizeDrillColumn({
            ...column,
            columnCode: column.columnCode || column.fieldName,
            columnLabel: column.columnLabel
          }))
          component.metrics = (component.metrics || []).map(item =>
            (item.metricCode === metric.metricCode || item.fieldName === metric.fieldName) ? { ...item, drillColumns } : item
          )
        } else {
          this.analysisDrill.fields = columns.map(column => ({
            ...(this.analysisDrill.fields.find(field => field.fieldName === column.fieldName) || {}),
            fieldName: column.fieldName,
            fieldLabel: column.columnLabel,
            width: column.width,
            visibleFlag: column.visibleFlag
          }))
        }
      }
      this.tableColumnDialog.visible = false
    },
    analysisDrillColumnWidth(field) {
      const component = this.analysisDrill.component
      const metricColumn = this.metricDrillColumn(this.analysisDrillMetric(component), field?.fieldName)
      if (metricColumn) {
        return Number(metricColumn.width) || Number(field?.width) || 140
      }
      const tableId = this.analysisDrillDetailComponentId(component)
      const table = this.findComponentById(tableId)
      const configured = (table?.columns || []).find(item => item.fieldName === field?.fieldName || item.columnCode === field?.fieldName)
      return Number(configured?.width) || Number(field?.width) || 140
    },
    analysisDrillColumnAlign(field) {
      const component = this.analysisDrill.component
      const metricColumn = this.metricDrillColumn(this.analysisDrillMetric(component), field?.fieldName)
      if (metricColumn) {
        return metricColumn.align || field?.align || 'left'
      }
      const tableId = this.analysisDrillDetailComponentId(component)
      const table = this.findComponentById(tableId)
      const configured = (table?.columns || []).find(item => item.fieldName === field?.fieldName || item.columnCode === field?.fieldName)
      return configured?.align || field?.align || 'left'
    },
    analysisDrillFormatPattern(field, value) {
      const component = this.analysisDrill.component
      const metricColumn = this.metricDrillColumn(this.analysisDrillMetric(component), field?.fieldName)
      if (metricColumn) {
        return this.resolveDrillFormatPattern(component, field, value, metricColumn.formatPattern)
      }
      const tableId = this.analysisDrillDetailComponentId(component)
      const table = this.findComponentById(tableId)
      const configured = (table?.columns || []).find(item => item.fieldName === field?.fieldName || item.columnCode === field?.fieldName)
      return this.resolveDrillFormatPattern(component, field, value, configured?.formatPattern)
    },
    normalizeDrillColumns(columns = []) {
      return (Array.isArray(columns) ? columns : [])
        .filter(column => column?.fieldName || column?.columnCode)
        .map((column, index) => this.normalizeDrillColumn({ ...column, sortNo: column.sortNo ?? index }))
    },
    normalizeDrillColumn(column = {}) {
      const fieldName = column.fieldName || column.columnCode || ''
      const sensitive = Number(column.sensitiveFlag) === 1
      return {
        fieldName,
        columnCode: column.columnCode || fieldName,
        columnLabel: column.columnLabel || column.fieldLabel || this.runtimeFieldLabel(fieldName),
        width: Math.max(80, Math.min(Math.floor(Number(column.width) || 140), 520)),
        align: ['left', 'center', 'right'].includes(column.align) ? column.align : 'left',
        formatPattern: column.formatPattern || 'RAW',
        sensitiveFlag: sensitive ? 1 : 0,
        maskPattern: sensitive ? (column.maskPattern || 'FULL') : '',
        visibleFlag: Number(column.visibleFlag) === 0 ? 0 : 1,
        sortNo: Number(column.sortNo) || 0
      }
    },
    metricVisibleDrillColumns(metric) {
      return this.normalizeDrillColumns(metric?.drillColumns || [])
        .filter(column => Number(column.visibleFlag) !== 0)
        .sort((a, b) => Number(a.sortNo) - Number(b.sortNo))
    },
    metricDrillColumn(metric, fieldName) {
      return this.metricVisibleDrillColumns(metric).find(column => column.fieldName === fieldName || column.columnCode === fieldName)
    },
    resolveDrillFormatPattern(component, field, value, preferredPattern = '') {
      if (preferredPattern && preferredPattern !== 'RAW') {
        return preferredPattern
      }
      if (field?.formatPattern && field.formatPattern !== 'RAW') {
        return field.formatPattern
      }
      const dimension = this.analysisDimensionItems(component).find(item => item.fieldName === field?.fieldName)
      if (dimension?.formatPattern && dimension.formatPattern !== 'RAW') {
        return dimension.formatPattern
      }
      return this.inferDisplayPattern(field?.fieldName, value)
    },
    inferDisplayPattern(fieldName, value) {
      const name = String(fieldName || '').toLowerCase()
      if (/(time|datetime|date|日期|时间)$/.test(name) || /(time|datetime|date)/.test(name)) {
        return /date$|日期$/.test(name) ? 'DATE' : 'DATETIME'
      }
      if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}([ tT]\d{2}:\d{2}:\d{2}(\.\d+)?)?/.test(value)) {
        return value.length > 10 ? 'DATETIME' : 'DATE'
      }
      return 'RAW'
    },
    runtimeMetricValue(component) {
      const metric = this.normalizeMetricCardItem(component)
      if (!metric.fieldName) {
        return '--'
      }
      const summaryRow = this.summaryRows[component.id] || {}
      const metricCode = component.metricCode || this.metricCardCode(component)
      if (summaryRow[metricCode] !== undefined && summaryRow[metricCode] !== null) {
        return this.formatNumber(summaryRow[metricCode])
      }
      return this.formatNumber(0)
    },
    runtimeMetricLabel(component) {
      const metric = this.normalizeMetricCardItem(component)
      if (!metric) {
        return ''
      }
      return metric.label || this.runtimeFieldLabel(metric.fieldName)
    },
    runtimeChartRows(component) {
      return this.chartRowsFromAggregate(component, this.aggregateRows[component.id] || [])
    },
    setChartRef(id) {
      return element => {
        if (element) {
          this.chartRefs[id] = element
        }
      }
    },
    isChart(component) {
      return ['BAR_CHART', 'LINE_CHART', 'PIE_CHART'].includes(component?.type)
    },
    normalizeChartDimensionFields(component) {
      return Array.from(new Set([
        ...(Array.isArray(component?.dimensionFields) ? component.dimensionFields : []),
        component?.dimensionField
      ].filter(Boolean)))
    },
    normalizeChartDimensionAliases(component) {
      const source = component?.dimensionAliases && typeof component.dimensionAliases === 'object'
        ? component.dimensionAliases
        : {}
      return this.normalizeChartDimensionFields(component).reduce((aliases, fieldName) => {
        aliases[fieldName] = source[fieldName] || this.runtimeFieldLabel(fieldName)
        return aliases
      }, {})
    },
    chartDimensionAlias(component, fieldName) {
      const aliases = this.normalizeChartDimensionAliases(component)
      return aliases[fieldName] || this.runtimeFieldLabel(fieldName)
    },
    normalizeChartMetricFields(component) {
      return Array.from(new Set(this.normalizeChartMetricItems(component).map(metric => metric.fieldName).filter(Boolean)))
    },
    normalizeChartMetricItems(component) {
      const rawMetrics = Array.isArray(component?.metrics) ? component.metrics : []
      const fallbackAggregate = component?.aggregate || 'SUM'
      if (rawMetrics.length) {
        return rawMetrics.map((metric, index) => ({
          uid: metric.uid || `chart_item_${index}`,
          fieldName: metric.fieldName || '',
          aggregate: metric.aggregate || fallbackAggregate,
          label: metric.label || metric.metricLabel || (metric.fieldName ? this.runtimeFieldLabel(metric.fieldName) : '')
        }))
      }
      const groupMetrics = this.normalizeChartMetricGroups(component)
        .flatMap(group => (group.metrics || []).map((metric, index) => ({
          uid: metric.uid || `chart_item_${index}`,
          fieldName: metric.fieldName || '',
          aggregate: metric.aggregate || group.aggregate || fallbackAggregate,
          label: metric.label || metric.metricLabel || (metric.fieldName ? this.runtimeFieldLabel(metric.fieldName) : '')
        })))
      return groupMetrics.length ? groupMetrics : [{
        uid: 'chart_item_0',
        fieldName: component?.fieldName || '',
        aggregate: fallbackAggregate,
        label: component?.fieldName ? this.runtimeFieldLabel(component.fieldName) : ''
      }]
    },
    normalizeChartMetricGroups(component) {
      const rawGroups = Array.isArray(component?.metricGroups) ? component.metricGroups : []
      const groups = rawGroups
        .map((group, index) => {
          const fallbackAggregate = group.aggregate || component?.aggregate || 'SUM'
          const rawMetrics = Array.isArray(group.metrics) ? group.metrics : []
          const metrics = rawMetrics.length
            ? rawMetrics.map((metric, metricIndex) => ({
              uid: metric.uid || `metric_item_${index}_${metricIndex}`,
              fieldName: metric.fieldName || '',
              aggregate: metric.aggregate || fallbackAggregate
            }))
            : (Array.isArray(group.fields) ? group.fields : []).map((fieldName, metricIndex) => ({
              uid: `metric_item_${index}_${metricIndex}`,
              fieldName,
              aggregate: fallbackAggregate
            }))
          return {
            uid: group.uid || `metric_group_${index}`,
            name: group.name || `指标组${index + 1}`,
            fields: Array.from(new Set(metrics.map(metric => metric.fieldName).filter(Boolean))),
            metrics,
            aggregate: fallbackAggregate
          }
        })
        .filter(group => (group.metrics || []).some(metric => metric.fieldName) || rawGroups.length === 1)
      if (groups.length) {
        return groups
      }
      const fields = Array.from(new Set([
        ...(Array.isArray(component?.metricFields) ? component.metricFields : []),
        component?.fieldName
      ].filter(Boolean)))
      const fallbackAggregate = component?.aggregate || 'SUM'
      return [{
        uid: 'metric_group_0',
        name: '默认指标组',
        fields,
        metrics: fields.length
          ? fields.map((fieldName, index) => ({
            uid: `metric_item_0_${index}`,
            fieldName,
            aggregate: fallbackAggregate
          }))
          : [{
            uid: 'metric_item_0_0',
            fieldName: '',
            aggregate: fallbackAggregate
          }],
        aggregate: fallbackAggregate
      }]
    },
    safeCode(value) {
      const normalized = String(value || '').trim().replace(/[^A-Za-z0-9_]/g, '_')
      return normalized || 'field'
    },
    shortComponentCode(component) {
      const raw = String(component?.id || '').trim()
      let hash = 0
      for (let index = 0; index < raw.length; index += 1) {
        hash = ((hash << 5) - hash) + raw.charCodeAt(index)
        hash |= 0
      }
      return Math.abs(hash).toString(36).slice(0, 8) || '0'
    },
    runtimeDimensionCodes(component) {
      const selector = this.dimensionSelectorFilters()[0]
      if (selector) {
        const selected = this.toDimensionCodeArray(this.form.params[selector.filterCode])
        if (selected.length) {
          return component.type === 'PIE_CHART' ? selected.slice(0, 1) : selected
        }
        const options = this.dimensionSelectorOptions(selector).map(option => option.value).filter(Boolean)
        if (options.length) {
          return component.type === 'PIE_CHART' ? options.slice(0, 1) : options
        }
      }
      const codes = Array.isArray(component.dimensionCodes) ? component.dimensionCodes.filter(Boolean) : []
      return component.type === 'PIE_CHART' ? codes.slice(0, 1) : codes
    },
    runtimeMetricCodes(component) {
      if (Array.isArray(component.metricCodes) && component.metricCodes.length) {
        return component.type === 'PIE_CHART' ? component.metricCodes.slice(0, 1) : component.metricCodes
      }
      return this.chartMetricItems(component)
        .filter(metric => metric.fieldName)
        .map((metric, metricIndex) => `cm_${this.shortComponentCode(component)}_${metricIndex}`)
    },
    runtimeDimensionCode(component) {
      return this.runtimeDimensionCodes(component)[0] || component.dimensionCode || `cd_${this.shortComponentCode(component)}_0`
    },
    normalizeMetricCardItems(component) {
      return [this.normalizeMetricCardItem(component)]
    },
    normalizeMetricCardItem(component) {
      const rawMetrics = Array.isArray(component?.metrics) ? component.metrics : []
      const fallbackAggregate = component?.aggregate || 'SUM'
      if (rawMetrics.length) {
        const metric = rawMetrics.find(item => item.fieldName) || rawMetrics[0]
        return {
          uid: metric.uid || 'metric_card_item_0',
          fieldName: metric.fieldName || '',
          aggregate: metric.aggregate || fallbackAggregate,
          label: component?.label || metric.label || metric.metricLabel || (metric.fieldName ? this.runtimeFieldLabel(metric.fieldName) : '')
        }
      }
      const fieldName = component?.fieldName || ''
      return {
        uid: 'metric_card_item_0',
        fieldName,
        aggregate: fallbackAggregate,
        label: component?.label || (fieldName ? this.runtimeFieldLabel(fieldName) : '')
      }
    },
    metricCardCodes(component) {
      const metric = this.normalizeMetricCardItem(component)
      return metric.fieldName ? [this.metricCardCode(component)] : []
    },
    metricCardCode(component) {
      return component?.metricCode || `mm_${this.shortComponentCode(component)}_0`
    },
    aggregateMetricFromRows(rows, fieldName, aggregate = 'SUM') {
      const values = (Array.isArray(rows) ? rows : [])
        .map(row => row?.[fieldName])
        .filter(value => value !== null && value !== undefined && value !== '')
      const normalizedAggregate = String(aggregate || 'SUM').toUpperCase()
      if (normalizedAggregate === 'COUNT') {
        return values.length
      }
      const numbers = values.map(value => Number(value)).filter(number => Number.isFinite(number))
      if (!numbers.length) {
        return 0
      }
      if (normalizedAggregate === 'AVG') {
        return numbers.reduce((sum, number) => sum + number, 0) / numbers.length
      }
      if (normalizedAggregate === 'MAX') {
        return Math.max(...numbers)
      }
      if (normalizedAggregate === 'MIN') {
        return Math.min(...numbers)
      }
      return numbers.reduce((sum, number) => sum + number, 0)
    },
    renderCharts() {
      this.flatComponents(this.layoutComponents).filter(component => this.isChart(component)).forEach(component => {
        const element = this.chartRefs[component.id]
        const data = this.runtimeChartRows(component)
        if (!element || !data.labels.length || !data.series.length) {
          return
        }
        const chart = this.chartInstances[component.id] || echarts.init(element)
        this.chartInstances[component.id] = chart
        chart.setOption(this.chartOption(component, data), true)
        chart.off('click')
      })
    },
    resizeCharts() {
      Object.values(this.chartInstances || {}).forEach(chart => chart.resize())
    },
    chartOption(component, data) {
      const labels = data.labels || []
      const series = data.series || []
      if (component.type === 'PIE_CHART') {
        const pieSeries = series.slice(0, 1)
        const pieData = (pieSeries[0]?.data || []).map((value, index) => ({
          name: labels[index],
          value
        }))
        return {
          tooltip: { trigger: 'item' },
          legend: { bottom: 0, type: 'scroll' },
          series: [{
            type: 'pie',
            radius: ['38%', '68%'],
            center: ['50%', '44%'],
            data: pieData
          }]
        }
      }
      return {
        tooltip: { trigger: 'axis' },
        grid: { left: 44, right: 16, top: 20, bottom: 36 },
        xAxis: { type: 'category', data: labels, axisLabel: { interval: 0, rotate: labels.length > 6 ? 30 : 0 } },
        yAxis: { type: 'value' },
        legend: { top: 0, type: 'scroll' },
        series: series.map(item => ({
          name: item.name,
          type: component.type === 'LINE_CHART' ? 'line' : 'bar',
          smooth: component.type === 'LINE_CHART',
          data: item.data,
          areaStyle: component.type === 'LINE_CHART' ? { opacity: 0.12 } : undefined
        }))
      }
    },
    chartRowsFromAggregate(component, aggregateGroups) {
      const groups = Array.isArray(aggregateGroups) && aggregateGroups.length && aggregateGroups[0]?.rows
        ? aggregateGroups
        : [{ dimensionIndex: 0, rows: Array.isArray(aggregateGroups) ? aggregateGroups : [] }]
      const metricCodes = this.runtimeMetricCodes(component)
      const activeMetricCodes = component.type === 'PIE_CHART' ? metricCodes.slice(0, 1) : metricCodes
      const metricItems = this.chartMetricItems(component)
      const activeGroups = groups.slice(0, 1)
      const labelSet = new Set()
      const rawRows = []
      activeGroups.forEach(group => {
        ;(group.rows || []).forEach(row => {
          labelSet.add(this.chartRowLabel(row, group.dimensionCodes || []))
          rawRows.push(row)
        })
      })
      const labels = Array.from(labelSet).slice(0, 12)
      const series = []
      activeGroups.forEach(group => {
        activeMetricCodes.forEach((metricCode, metricIndex) => {
          const metricItem = metricItems[metricIndex] || {}
          const metricLabel = metricItem.label || this.runtimeFieldLabel(metricItem.fieldName || metricCode)
          series.push({
            name: metricLabel,
            data: labels.map(label => {
              const row = (group.rows || []).find(item => this.chartRowLabel(item, group.dimensionCodes || []) === label)
              return this.numericValue(row?.[metricCode])
            })
          })
        })
      })
      return { labels, series, rawRows }
    },
    runtimeDimensionLabel(dimensionCode, dimensionIndex = 0) {
      const selector = this.dimensionSelectorFilters()[0]
      const options = selector ? this.dimensionSelectorOptions(selector) : []
      const option = options.find(item => item.value === dimensionCode) || options[dimensionIndex]
      return option?.label || dimensionCode || '维度'
    },
    chartMetricItems(component) {
      const metrics = this.normalizeChartMetricItems(component)
        .filter(metric => metric.fieldName)
        .map(metric => ({
          fieldName: metric.fieldName,
          aggregate: metric.aggregate || component.aggregate || 'SUM',
          label: metric.label || this.runtimeFieldLabel(metric.fieldName)
        }))
      return component?.type === 'PIE_CHART' ? metrics.slice(0, 1) : metrics
    },
    chartRowLabel(row, dimensionCodes = []) {
      const count = Math.max(1, dimensionCodes.length || this.chartRowDimensionCount(row))
      const values = []
      for (let index = 0; index < count; index++) {
        const key = index === 0 ? 'dimension_value' : `dimension_value_${index}`
        const value = row?.[key]
        values.push(value === null || value === undefined || value === '' ? '未分组' : String(value))
      }
      return values.join(' / ')
    },
    chartRowDimensionCount(row) {
      if (!row || typeof row !== 'object') {
        return 1
      }
      let count = row.dimension_value === undefined ? 0 : 1
      Object.keys(row).forEach(key => {
        const match = /^dimension_value_(\d+)$/.exec(key)
        if (match) {
          count = Math.max(count, Number(match[1]) + 1)
        }
      })
      return count || 1
    },
    hasChartData(data) {
      return Boolean(data?.labels?.length && data?.series?.length)
    },
    numericValue(value) {
      const number = Number(value)
      return Number.isFinite(number) ? number : 0
    },
    formatNumber(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return '--'
      }
      return Number.isInteger(number) ? String(number) : number.toFixed(2).replace(/\.?0+$/, '')
    },
    formatDisplayValue(value, pattern = 'RAW') {
      if (value === null || value === undefined || value === '') {
        return '--'
      }
      const normalized = String(pattern || 'RAW').toUpperCase()
      if (['YEAR', 'MONTH', 'DATE', 'DAY', 'DATETIME'].includes(normalized)) {
        return this.formatDateValue(value, normalized)
      }
      if (normalized === 'NUMBER') {
        const number = Number(value)
        return Number.isFinite(number) ? String(Math.round(number)) : String(value)
      }
      if (normalized === 'NUMBER_2') {
        const number = Number(value)
        return Number.isFinite(number) ? number.toFixed(2) : String(value)
      }
      if (normalized === 'AMOUNT') {
        const number = Number(value)
        return Number.isFinite(number) ? number.toFixed(2) : String(value)
      }
      if (normalized === 'PERCENT') {
        const number = Number(value)
        return Number.isFinite(number) ? `${(number * 100).toFixed(2)}%` : String(value)
      }
      if (normalized === 'PERCENT_100') {
        const number = Number(value)
        return Number.isFinite(number) ? `${number.toFixed(2)}%` : String(value)
      }
      return String(value)
    },
    formatDateValue(value, pattern) {
      const date = value instanceof Date ? value : new Date(String(value).replace(' ', 'T'))
      if (Number.isNaN(date.getTime())) {
        return String(value)
      }
      const pad = number => String(number).padStart(2, '0')
      const year = date.getFullYear()
      const month = pad(date.getMonth() + 1)
      const day = pad(date.getDate())
      const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
      if (pattern === 'YEAR') {
        return String(year)
      }
      if (pattern === 'MONTH') {
        return `${year}-${month}`
      }
      if (pattern === 'DATETIME') {
        return `${year}-${month}-${day} ${time}`
      }
      return `${year}-${month}-${day}`
    }
  }
}
</script>

<style scoped>
.report-runtime-page {
  min-height: calc(100vh - 32px);
  padding: 12px;
  background:
    radial-gradient(circle at 12% 0%, rgba(44, 123, 229, 0.10), transparent 26%),
    linear-gradient(180deg, #f4f9ff 0%, #eef6ff 100%);
}

.report-runtime-hero,
.panel {
  border: 1px solid #d8e7fb;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 8px 22px rgba(43, 92, 151, 0.08);
}

.report-runtime-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
  padding: 14px 18px;
}

.report-runtime-brand {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 14px;
}

.report-runtime-icon {
  display: inline-flex;
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: linear-gradient(135deg, #4ea1ff, #1f6dff);
  color: #fff;
  font-size: 24px;
  box-shadow: 0 8px 18px rgba(31, 109, 255, 0.24);
}

.report-runtime-brand h1 {
  margin: 0;
  color: #10233f;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0;
}

.report-runtime-brand p {
  margin: 4px 0 0;
  color: #68809d;
  font-size: 13px;
}

.report-runtime-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 10px;
}

.report-runtime-actions :deep(.el-button),
.query-action-row :deep(.el-button) {
  height: 36px;
  padding: 0 16px;
  border-color: #d7e4f5;
  border-radius: 6px;
  color: #17324d;
  font-weight: 700;
}

.panel {
  margin-bottom: 10px;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  color: #10233f;
  font-size: 15px;
  font-weight: 800;
}

.panel-title .el-icon {
  color: #1f6dff;
}

.query-config-panel {
  padding: 16px 18px 14px;
}

.query-config-panel :deep(.el-form) {
  margin: 0;
}

.result-panel {
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}

.result-panel > .panel-title {
  margin: 0 0 10px;
  padding: 14px 16px;
  border: 1px solid #d8e7fb;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 8px 22px rgba(43, 92, 151, 0.08);
}

.query-config-panel :deep(.el-select),
.query-config-panel :deep(.el-input),
.query-config-panel :deep(.el-date-editor) {
  width: 100%;
}

.query-config-panel :deep(.el-input__wrapper),
.query-config-panel :deep(.el-select__wrapper) {
  min-height: 34px;
  border-radius: 5px;
  box-shadow: 0 0 0 1px #d9e5f4 inset;
}

.query-config-panel :deep(.el-range-editor.el-input__wrapper) {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  height: 34px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 34px;
  padding: 0 6px;
}

.query-config-panel :deep(.el-range-editor .el-range-input) {
  width: 0;
  min-width: 0;
  flex: 1 1 0;
  font-size: 12px;
}

.query-config-panel :deep(.el-range-editor .el-range-separator) {
  flex: 0 0 auto;
  min-width: 18px;
  padding: 0 2px;
  font-size: 12px;
}

.query-config-panel :deep(.el-range-editor .el-range__icon),
.query-config-panel :deep(.el-range-editor .el-range__close-icon) {
  flex: 0 0 auto;
  width: 14px;
  margin-right: 2px;
  font-size: 12px;
}

.query-config-panel :deep(.el-range-editor .el-range__close-icon) {
  margin-left: 2px;
  margin-right: 0;
}

.query-config-panel :deep(.el-form-item__label) {
  color: #10233f;
  font-size: 13px;
  font-weight: 700;
}

.query-template-row {
  display: grid;
  grid-template-columns: minmax(260px, 360px) minmax(180px, 240px);
  gap: 14px;
}

.query-filter-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 10px 14px;
}

.runtime-query-filters {
  min-width: 0;
}

.query-filter-field {
  min-width: 0;
}

.query-filter-field :deep(.el-select),
.query-filter-field :deep(.el-input),
.query-filter-field :deep(.el-date-editor),
.query-filter-field :deep(.el-tree-select) {
  width: 100%;
}

.query-filter-field :deep(.el-checkbox-group),
.runtime-query-control :deep(.el-checkbox-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
}

.query-filter-field :deep(.el-input__wrapper),
.query-filter-field :deep(.el-select__wrapper) {
  min-height: 34px;
  border-radius: 5px;
  box-shadow: 0 0 0 1px #d9e5f4 inset;
}

.query-filter-field :deep(.el-range-editor.el-input__wrapper) {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  height: 34px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 34px;
  padding: 0 6px;
}

.query-config-panel :deep(.query-date-range-picker.el-date-editor),
.query-filter-field :deep(.query-date-range-picker.el-date-editor) {
  --el-date-editor-daterange-width: 100%;
  --el-date-editor-datetimerange-width: 100%;
  width: 100% !important;
  max-width: 100%;
  min-width: 0 !important;
}

.query-config-panel :deep(.query-date-range-picker.el-range-editor.el-input__wrapper),
.query-filter-field :deep(.query-date-range-picker.el-range-editor.el-input__wrapper) {
  display: flex;
  box-sizing: border-box;
  height: 34px !important;
  min-height: 34px !important;
  align-items: center;
  padding: 0 8px;
  line-height: 34px;
}

.query-config-panel :deep(.query-date-range-picker .el-range-input),
.query-filter-field :deep(.query-date-range-picker .el-range-input) {
  width: 0 !important;
  height: 32px;
  min-width: 0;
  flex: 1 1 0;
  line-height: 32px;
}

.query-config-panel :deep(.query-date-range-picker .el-range-separator),
.query-filter-field :deep(.query-date-range-picker .el-range-separator) {
  height: 32px;
  min-width: 18px;
  flex: 0 0 18px;
  padding: 0 2px;
  line-height: 32px;
  text-align: center;
}

.query-filter-field :deep(.el-range-editor .el-range-input) {
  width: 0;
  min-width: 0;
  flex: 1 1 0;
  font-size: 12px;
}

.query-filter-field :deep(.el-range-editor .el-range-separator) {
  flex: 0 0 auto;
  min-width: 18px;
  padding: 0 2px;
  font-size: 12px;
}

.query-filter-field :deep(.el-range-editor .el-range__icon),
.query-filter-field :deep(.el-range-editor .el-range__close-icon) {
  flex: 0 0 auto;
  width: 14px;
  margin-right: 2px;
  font-size: 12px;
}

.query-filter-field :deep(.el-range-editor .el-range__close-icon) {
  margin-left: 2px;
  margin-right: 0;
}

.query-filter-label {
  display: block;
  margin-bottom: 6px;
  color: #10233f;
  font-size: 13px;
  font-weight: 700;
}

.query-filter-grid :deep(.el-form-item) {
  min-width: 0;
  margin-bottom: 8px;
}

.query-filter-grid :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}

.query-action-row {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.runtime-grid {
  display: grid;
  box-sizing: border-box;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: 1px;
  grid-auto-flow: row;
  gap: 6px 10px;
}

.runtime-widget {
  display: flex;
  box-sizing: border-box;
  min-width: 0;
  flex-direction: column;
  padding: 14px 16px;
  border: 1px solid #d8e7fb;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 8px 22px rgba(43, 92, 151, 0.08);
  overflow: hidden;
}

.runtime-widget-head {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  color: #10233f;
  font-weight: 800;
}

.runtime-widget-head span::before {
  display: inline-block;
  width: 16px;
  height: 16px;
  margin-right: 8px;
  border-radius: 4px;
  background: linear-gradient(135deg, #4ea1ff, #1f6dff);
  vertical-align: -3px;
  content: "";
}

.runtime-widget-BUTTON {
  padding: 0;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
  overflow: visible;
}

.runtime-widget--query-control {
  padding: 0;
  border-color: transparent;
  background: transparent;
  box-shadow: none;
  overflow: hidden;
}

.runtime-widget-PANEL {
  padding: 0;
}

.runtime-widget-PANEL .runtime-widget-head {
  min-height: 38px;
  margin-bottom: 0;
  padding: 0 10px;
  border-bottom: 1px solid #e6eef8;
  font-weight: 700;
}

.runtime-widget-PANEL .runtime-panel-workspace {
  flex: 1;
  height: auto;
  margin: 12px;
}

.runtime-panel-workspace {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  border: 1px solid #d8e7fb;
  border-radius: 8px;
  background: #f8fbff;
  overflow: visible;
}

.runtime-panel-workspace--emphasis {
  border-color: #b9d8ff;
  background: #f5f9ff;
}

.runtime-panel-workspace--divider {
  border-style: solid;
}

.runtime-panel-workspace--query-form {
  background: #f8fbff;
}

.runtime-panel-workspace--query-form .runtime-panel-grid {
  grid-auto-rows: 1px;
  gap: 0 14px;
}

.runtime-panel-block__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 0 10px;
  border-bottom: 1px solid #e6eef8;
  color: #17324d;
  font-weight: 700;
}

.runtime-panel-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: 1px;
  gap: 8px;
  min-height: 0;
  flex: 1;
}

.runtime-panel-empty {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #7b8da4;
  font-size: 12px;
}

.runtime-panel-child {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  padding: 10px;
  border: 1px solid #d8e7fb;
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}

.runtime-panel-child--button {
  padding: 0;
  border-color: transparent;
  background: transparent;
  overflow: visible;
}

.runtime-panel-child--query-control {
  padding: 0;
  border-color: transparent;
  background: transparent;
  overflow: hidden;
}

.runtime-panel-child--query-form-item,
.runtime-panel-child--query-form-action {
  padding: 0;
  border: 0;
  background: transparent;
}

.runtime-panel-child-head {
  margin-bottom: 8px;
}

.runtime-button-wrap {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 40px;
  align-items: center;
  padding: 0;
}

.runtime-button-wrap :deep(.el-button) {
  max-width: 100%;
}

.runtime-button-wrap :deep(.el-button span) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.runtime-panel-child--query-form-action .runtime-button-wrap {
  box-sizing: border-box;
  min-height: 0;
  padding-top: 24px;
}

.runtime-query-control {
  display: flex;
  min-width: 0;
  height: 100%;
  align-items: center;
}

.runtime-query-control .query-filter-field {
  width: 100%;
}

.runtime-panel-child--query-form-item .runtime-query-control {
  align-items: stretch;
}

.runtime-panel-child--query-form-item .query-filter-field {
  display: flex;
  height: 100%;
  flex-direction: column;
  justify-content: flex-start;
}

.runtime-panel-child--query-form-item .query-filter-label {
  flex: 0 0 18px;
  height: 18px;
  margin-bottom: 6px;
  line-height: 18px;
}

.runtime-panel-child--query-form-item .query-filter-field :deep(.el-select),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-input),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-date-editor),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-tree-select) {
  flex: 0 0 34px;
}

.runtime-panel-child--query-control .query-filter-field,
.runtime-panel-child--query-form-item .query-filter-field {
  width: 100%;
  min-width: 0;
}

.runtime-panel-child--query-control .query-filter-field :deep(.el-select),
.runtime-panel-child--query-control .query-filter-field :deep(.el-input),
.runtime-panel-child--query-control .query-filter-field :deep(.el-date-editor),
.runtime-panel-child--query-control .query-filter-field :deep(.el-tree-select),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-select),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-input),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-date-editor),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-tree-select) {
  width: 100% !important;
  max-width: 100%;
  min-width: 0 !important;
  align-self: stretch;
}

.runtime-panel-child--query-form-item .query-filter-field :deep(.el-input__wrapper),
.runtime-panel-child--query-form-item .query-filter-field :deep(.el-select__wrapper) {
  box-sizing: border-box;
  width: 100%;
  height: 34px;
  max-height: 34px;
  min-height: 34px;
  overflow: hidden;
}

.runtime-panel-child--query-form-item .query-filter-field :deep(.el-select__selection) {
  min-width: 0;
  flex-wrap: nowrap;
  overflow: hidden;
}

.runtime-panel-child--query-form-item .query-filter-field :deep(.el-select__selected-item) {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.runtime-panel-child--query-form-item .query-filter-field :deep(.el-checkbox-group) {
  min-width: 0;
  max-height: 34px;
  align-items: center;
  overflow: hidden;
}

.runtime-panel-child--query-control .query-filter-field :deep(.query-date-range-picker.el-date-editor),
.runtime-panel-child--query-form-item .query-filter-field :deep(.query-date-range-picker.el-date-editor) {
  --el-date-editor-daterange-width: 100%;
  --el-date-editor-datetimerange-width: 100%;
  width: 100% !important;
  max-width: 100%;
  min-width: 0 !important;
  align-self: stretch;
}

.runtime-panel-child--query-control .query-filter-field :deep(.query-date-range-picker.el-range-editor.el-input__wrapper),
.runtime-panel-child--query-form-item .query-filter-field :deep(.query-date-range-picker.el-range-editor.el-input__wrapper) {
  display: flex;
  box-sizing: border-box;
  height: 34px !important;
  min-height: 34px !important;
  flex: 0 0 34px;
  align-items: center;
  overflow: hidden;
  padding: 0 8px;
  line-height: 34px;
}

.runtime-panel-child--query-control .query-filter-field :deep(.query-date-range-picker .el-range-input),
.runtime-panel-child--query-form-item .query-filter-field :deep(.query-date-range-picker .el-range-input) {
  width: 0 !important;
  height: 32px;
  min-width: 0;
  flex: 1 1 0;
  line-height: 32px;
}

.runtime-panel-child--query-control .query-filter-field :deep(.query-date-range-picker .el-range-separator),
.runtime-panel-child--query-form-item .query-filter-field :deep(.query-date-range-picker .el-range-separator) {
  height: 32px;
  min-width: 18px;
  flex: 0 0 18px;
  padding: 0 2px;
  line-height: 32px;
  text-align: center;
}

.runtime-metric {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  border-radius: 8px;
  background: linear-gradient(135deg, #f7fbff, #ffffff);
  padding: 10px 16px;
}

.runtime-metric::before {
  display: none;
}

.runtime-metric-main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.runtime-metric-icon {
  display: flex;
  width: 48px;
  height: 48px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #eaf3ff;
  color: #1f6dff;
  font-size: 22px;
}

.runtime-metric strong {
  display: block;
  color: #1f6dff;
  font-size: 26px;
  line-height: 1.15;
}

.runtime-metric span,
.runtime-text {
  display: block;
  color: #5f7185;
  line-height: 1.7;
}


.runtime-chart-canvas,
.runtime-chart-wrap {
  width: 100%;
  flex: 1;
  min-height: 0;
}

.runtime-dimension-selector {
  display: flex;
  align-items: center;
  min-height: 72px;
}

.runtime-dimension-selector :deep(.el-select) {
  width: 100%;
}

.runtime-dimension-selector :deep(.el-checkbox-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.runtime-table-scroll {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 8px;
}

.runtime-detail-table-scroll {
  flex: 0 0 auto;
  overflow-y: hidden;
  padding-bottom: 0;
}

.runtime-analysis-table-scroll {
  flex: 0 0 auto;
  overflow-y: hidden;
  padding-bottom: 0;
}

.runtime-table-scroll > .wide-data-table {
  flex: 1 1 auto;
  min-height: 0;
}

.runtime-table-scroll > .wide-data-table :deep(.el-table__inner-wrapper),
.runtime-table-scroll > .wide-data-table :deep(.el-table__body-wrapper) {
  min-height: 0;
}

.wide-data-table {
  width: 100%;
  min-width: max-content;
}

.wide-data-table :deep(.el-table__header th) {
  background: #f2f7ff;
  color: #10233f;
  font-weight: 700;
}

.wide-data-table :deep(.el-table__row) {
  color: #1f2f46;
}

.wide-data-table :deep(.el-table__row:hover > td.el-table__cell) {
  background: #f7fbff;
}

.wide-data-table :deep(.el-table__body-wrapper),
.wide-data-table :deep(.el-table__header-wrapper) {
  overflow-x: hidden;
}

.analysis-drill-link {
  min-height: auto;
  padding: 0;
  font-weight: 700;
}

.analysis-drill-dialog :deep(.el-dialog__body) {
  padding-top: 8px;
}

.analysis-drill-path {
  margin-bottom: 12px;
  color: #5f7185;
  font-size: 13px;
  line-height: 1.6;
  word-break: break-all;
}

.analysis-drill-table-wrap {
  max-height: 540px;
}

.table-view-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 6px;
}

.table-column-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.table-column-list {
  display: flex;
  max-height: 520px;
  flex-direction: column;
  gap: 8px;
  overflow: auto;
}

.table-column-config-row {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) 132px 108px;
  gap: 10px;
  align-items: center;
  padding: 8px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: #fff;
}

.table-column-name {
  overflow: hidden;
  color: var(--el-text-color-primary);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-column-actions {
  display: flex;
  justify-content: flex-end;
}

.runtime-pagination {
  display: flex;
  flex: 0 0 auto;
  justify-content: flex-end;
  margin-top: 12px;
}

.embedded-report-query {
  min-height: 0;
  padding: 0;
  background: transparent;
}

.embedded-report-query :deep(.panel) {
  margin-bottom: 12px;
}

.embedded-report-query .query-action-row {
  margin-top: 0;
}

.embedded-report-query .query-config-panel {
  padding-bottom: 12px;
}

.embedded-report-query .query-config-panel :deep(.el-form-item) {
  margin-bottom: 0;
}

.embedded-report-query .query-filter-grid {
  gap: 8px 12px;
}

.embedded-report-query .runtime-table-scroll {
  overflow-y: visible;
}

@media (max-width: 960px) {
  .report-runtime-page {
    padding: 8px;
  }

  .report-runtime-hero {
    align-items: flex-start;
    flex-direction: column;
  }

  .report-runtime-actions {
    width: 100%;
    flex-wrap: wrap;
  }

  .query-template-row,
  .query-filter-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }

  .query-template-row > *,
  .query-filter-grid :deep(.el-form-item) {
    grid-column: span 6 !important;
  }

  .runtime-grid {
    display: flex;
    flex-direction: column;
  }

  .runtime-widget {
    min-height: auto !important;
  }
}
</style>



