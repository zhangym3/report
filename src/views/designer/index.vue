<template>
  <div class="designer-page">
    <div class="designer-toolbar">
      <div>
        <div class="designer-title">{{ template.templateName || templateCode }}</div>
        <div class="designer-subtitle">{{ template.datasetCode || '-' }}</div>
      </div>
      <div class="toolbar-actions">
        <el-button @click="$router.push('/template')">返回</el-button>
        <el-button :loading="previewing" @click="preview">预览</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存设计</el-button>
        <el-button type="success" :loading="publishing" @click="publish">发布</el-button>
      </div>
    </div>

    <div class="designer-shell">
      <aside class="designer-panel left-panel">
        <div class="panel-section">
          <div class="panel-title">组件库</div>
          <div class="component-library-list">
            <div
              v-for="item in componentCatalog"
              :key="item.type"
              class="component-item"
              draggable="true"
              @dragstart="onCatalogDrag(item)"
            >
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ item.label }}</span>
            </div>
          </div>
        </div>
      </aside>

      <main class="canvas-wrap" @dragover.prevent @drop="dropOnCanvas">
        <section
          class="canvas-section filter-canvas"
          :class="{ 'canvas-section--background-removed': !filterPanelVisible }"
          :style="filterSectionStyle()"
          @dragover="handleFilterCanvasDragOver"
          @drop="dropOnFilterArea"
        >
          <div v-if="filterPanelVisible" class="canvas-section-head">
            <div>
              <strong>查询条件区</strong>
              <span>拖入字段生成条件，运行页按此布局展示</span>
            </div>
            <div class="layout-actions">
              <span>上边距</span>
              <el-input-number
                v-model="filterSectionMarginTop"
                size="small"
                :min="0"
                :max="96"
                :step="4"
                controls-position="right"
                @change="onSectionMarginChange"
              />
              <span>下边距</span>
              <el-input-number
                v-model="filterSectionMarginBottom"
                size="small"
                :min="0"
                :max="96"
                :step="4"
                controls-position="right"
                @change="onSectionMarginChange"
              />
              <span>默认查询按钮</span>
              <el-switch v-model="queryPanelConfig.showDefaultQueryButton" />
              <el-button size="small" type="danger" plain @click.stop="removeSectionPanel('filter')">
                <el-icon><Delete /></el-icon>
                <span>删除背景</span>
              </el-button>
            </div>
          </div>
          <div v-if="visibleFilterCanvasItems.length" class="filter-canvas-grid">
            <div
              v-for="filter in visibleFilterCanvasItems"
              :key="filter.uid || filter.filterCode || filter.sourceIndex"
              class="filter-canvas-item"
              :class="{
                active: selectedFilterUid === filter.uid,
                dragging: isDraggingFilter(filter.sourceIndex),
                'drag-over': isFilterDragOver(filter.sourceIndex)
              }"
              :style="filterCanvasStyle(filter)"
              draggable="true"
              @click.stop="selectFilter(filter)"
              @dragstart.stop="startFilterDrag(filter.sourceIndex)"
              @dragenter="enterFilterDrag(filter.sourceIndex, $event)"
              @dragover="enterFilterDrag(filter.sourceIndex, $event)"
              @drop="dropFilterDrag(filter.sourceIndex, $event)"
              @dragend.stop="endFilterDrag"
            >
              <div class="filter-label">
                <span>{{ filter.filterLabel || resolveFieldLabel(filter.fieldName) || '未命名条件' }}</span>
                <em v-if="filter.requiredFlag === 1">*</em>
                <el-button class="filter-delete-btn" link type="danger" @click.stop="removeFilter(filter.sourceIndex)">
                  <el-icon><Delete /></el-icon>
                </el-button>
              </div>
              <div class="filter-control-preview">
                <el-icon><component :is="filterIcon(filter)" /></el-icon>
                <span>{{ filterComponentName(filter.componentType) }}</span>
              </div>
            </div>
          </div>
          <div v-else-if="filterPanelVisible" class="empty-filter-canvas">从左侧拖入字段，或点击添加条件</div>
        </section>
        <section
          class="canvas-section result-canvas"
          :class="{ 'canvas-section--background-removed': !resultPanelVisible }"
          :style="resultSectionStyle()"
        >
          <div v-if="resultPanelVisible" class="canvas-section-head">
            <div>
              <strong>结果展示区</strong>
              <span>拖入面板、查询控件、按钮、图表或表格组件</span>
            </div>
            <div class="layout-actions">
              <span>区域上边距</span>
              <el-input-number
                v-model="resultSectionMarginTop"
                size="small"
                :min="0"
                :max="96"
                :step="4"
                controls-position="right"
                @change="onSectionMarginChange"
              />
              <span>区域下边距</span>
              <el-input-number
                v-model="resultSectionMarginBottom"
                size="small"
                :min="0"
                :max="96"
                :step="4"
                controls-position="right"
                @change="onSectionMarginChange"
              />
              <span>上边距</span>
              <el-input-number
                v-model="layoutPaddingTop"
                size="small"
                :min="0"
                :max="96"
                :step="4"
                controls-position="right"
                @change="onLayoutPaddingChange"
              />
              <span>下边距</span>
              <el-input-number
                v-model="layoutPaddingBottom"
                size="small"
                :min="0"
                :max="96"
                :step="4"
                controls-position="right"
                @change="onLayoutPaddingChange"
              />
              <el-button size="small" type="danger" plain @click.stop="removeSectionPanel('result')">
                <el-icon><Delete /></el-icon>
                <span>删除背景</span>
              </el-button>
            </div>
          </div>
        <div
          class="canvas-grid"
          :style="resultGridStyle()"
          @dragover.prevent="handleResultCanvasDragOver"
          @drop.prevent.stop="dropOnResultCanvas"
        >
          <div v-if="!components.length && resultPanelVisible" class="empty-canvas">
            从左侧拖入组件
          </div>
          <div
            v-for="(component, componentIndex) in components"
            :key="component.id"
            class="canvas-component"
            :class="{
              active: selectedId === component.id,
              dragging: isDraggingResultComponent(component),
              'drag-over': isResultComponentDragOver(component),
              'canvas-component--button': component.type === 'BUTTON',
              'canvas-component--query-control': isQueryControlComponent(component)
            }"
            :style="componentStyle(component)"
            draggable="true"
            @click.stop="selectComponent(component.id)"
            @dragstart.stop="startResultComponentDrag(componentIndex, $event)"
            @dragenter.prevent.stop="enterResultComponentDrag(componentIndex, $event)"
            @dragover.prevent.stop="enterResultComponentDrag(componentIndex, $event)"
            @drop.prevent.stop="dropResultComponentDrag(componentIndex, component, $event)"
            @dragend.stop="endResultComponentDrag"
          >
            <el-button
              v-if="(component.type === 'BUTTON' || isQueryControlComponent(component)) && selectedId === component.id"
              class="component-floating-delete"
              link
              type="danger"
              @click.stop="removeComponent(component.id)"
            >
              <el-icon><Delete /></el-icon>
            </el-button>
            <div v-if="component.type !== 'BUTTON' && !isQueryControlComponent(component)" class="component-head">
              <el-icon class="component-head-icon"><component :is="componentIcon(component)" /></el-icon>
              <span @click.stop="selectComponent(component.id)">{{ component.title }}</span>
              <el-button link type="danger" @click.stop="removeComponent(component.id)">
                <el-icon><Delete /></el-icon>
              </el-button>
            </div>
            <div class="component-body">
              <div v-if="component.type === 'TEXT'" class="text-preview">{{ component.text || '文本标题' }}</div>
              <div
                v-else-if="isQueryControlComponent(component)"
                class="query-control-preview query-control-preview--real"
                @mousedown.stop="selectComponent(component.id)"
                @click.stop
              >
                <template v-if="queryControlFilter(component)">
                  <div class="query-control-preview-label">
                    <span>{{ queryControlFilter(component).filterLabel }}</span>
                    <em v-if="queryControlFilter(component).requiredFlag === 1">*</em>
                  </div>
                  <el-checkbox-group
                    v-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(component)) === 'BUTTON'"
                    v-model="previewParams[queryControlParamKey(component)]"
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  >
                    <el-checkbox-button
                      v-for="dimension in previewDimensionSelectorItems(queryControlFilter(component))"
                      :key="dimension.dimensionCode"
                      :value="dimension.dimensionCode"
                    >
                      {{ dimension.dimensionLabel }}
                    </el-checkbox-button>
                  </el-checkbox-group>
                  <el-checkbox-group
                    v-else-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(component)) === 'CHECKBOX'"
                    v-model="previewParams[queryControlParamKey(component)]"
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  >
                    <el-checkbox
                      v-for="dimension in previewDimensionSelectorItems(queryControlFilter(component))"
                      :key="dimension.dimensionCode"
                      :value="dimension.dimensionCode"
                    >
                      {{ dimension.dimensionLabel }}
                    </el-checkbox>
                  </el-checkbox-group>
                  <el-select
                    v-else-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR'"
                    v-model="previewParams[queryControlParamKey(component)]"
                    multiple
                    filterable
                    clearable
                    :placeholder="queryControlFilter(component).filterLabel || '选择分析维度'"
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  >
                    <el-option
                      v-for="dimension in previewDimensionSelectorItems(queryControlFilter(component))"
                      :key="dimension.dimensionCode"
                      :label="dimension.dimensionLabel"
                      :value="dimension.dimensionCode"
                    />
                  </el-select>
                  <el-date-picker
                    v-else-if="queryControlFilter(component).componentType === 'DATE'"
                    v-model="previewParams[queryControlParamKey(component)]"
                    type="date"
                    value-format="YYYY-MM-DD"
                    placeholder="选择日期"
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  />
                  <el-date-picker
                    v-else-if="queryControlFilter(component).componentType === 'DATE_RANGE'"
                    v-model="previewParams[queryControlParamKey(component)]"
                    class="query-date-range-picker"
                    type="daterange"
                    value-format="YYYY-MM-DD"
                    range-separator="至"
                    start-placeholder="开始日期"
                    end-placeholder="结束日期"
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  />
                  <el-select
                    v-else-if="queryControlFilter(component).componentType === 'SELECT'"
                    v-model="previewParams[queryControlParamKey(component)]"
                    :multiple="isMultipleFilter(queryControlFilter(component))"
                    filterable
                    clearable
                    :placeholder="queryControlFilter(component).filterLabel"
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  >
                    <el-option v-for="option in filterOptions(queryControlFilter(component))" :key="option.value" :label="option.label" :value="option.value" />
                  </el-select>
                  <el-tree-select
                    v-else-if="queryControlFilter(component).componentType === 'TREE_SELECT'"
                    v-model="previewParams[queryControlParamKey(component)]"
                    :data="filterTreeOptions(queryControlFilter(component))"
                    :props="treeSelectProps"
                    :multiple="isMultipleFilter(queryControlFilter(component))"
                    filterable
                    clearable
                    check-strictly
                    node-key="value"
                    :render-after-expand="false"
                    :placeholder="queryControlFilter(component).filterLabel"
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  />
                  <el-input
                    v-else
                    v-model="previewParams[queryControlParamKey(component)]"
                    :placeholder="queryControlFilter(component).filterLabel"
                    clearable
                    @change="onPreviewParamChange(queryControlFilter(component))"
                  />
                </template>
                <div v-else class="hint">未绑定查询字段</div>
              </div>
              <div v-else-if="component.type === 'QUERY_FILTERS'" class="query-filters-preview">
            <div v-if="filters.length" class="query-filters-preview-grid">
              <div v-for="filter in filters" :key="filter.uid || filter.filterCode" class="query-filter-preview-item" :style="{ gridColumn: `span ${Math.max(3, Math.min(Number(filter.w) || 3, 12))}` }">
                    <span>{{ filter.filterLabel || resolveFieldLabel(filter.fieldName) || '查询条件' }}</span>
                    <small>{{ filterComponentName(filter.componentType) }}</small>
                  </div>
                </div>
                <div v-else class="hint">当前报表未配置查询条件</div>
              </div>
              <div v-else-if="component.type === 'METRIC_CARD'" class="metric-preview">
                <div class="metric-preview-main">
                  <div class="metric-card-icon">
                    <el-icon><component :is="metricCardIcon(component)" /></el-icon>
                  </div>
                  <div>
                    <span>{{ metricPreviewValue(component) }}</span>
                    <small>{{ metricCardPreviewText(component) }}</small>
                  </div>
                </div>
              </div>
              <div
                v-else-if="component.type === 'PANEL'"
                class="panel-workspace"
                :class="[
                  `panel-workspace--${component.panelStyle || 'plain'}`,
                  { 'panel-workspace--query-form': isQueryFormPanel(component) }
                ]"
                :style="panelWorkspaceStyle(component)"
                @dragover.prevent.stop="handlePanelWorkspaceDragOver(component, $event)"
                @drop.prevent.stop="dropOnPanel(component, $event)"
              >
                <div v-if="!panelChildren(component).length" class="panel-workspace-empty">拖入组件到面板区域</div>
                <div
                  v-for="child in panelChildren(component)"
                  :key="child.id"
                  class="panel-child-component"
                  :class="{
                    active: selectedId === child.id,
                    dragging: isDraggingPanelComponent(component, child),
                    'drag-over': isPanelComponentDragOver(component, child),
                    'panel-child-component--button': child.type === 'BUTTON',
                    'panel-child-component--query-control': isQueryControlComponent(child),
                    'panel-child-component--query-form-item': isQueryFormPanel(component) && isQueryControlComponent(child),
                    'panel-child-component--query-form-action': isQueryFormPanel(component) && child.type === 'BUTTON'
                  }"
                  :style="panelChildStyle(child, component)"
                  draggable="true"
                  @click.stop="selectComponent(child.id)"
                  @dragstart.stop="startPanelComponentDrag(component, child, $event)"
                  @dragenter.prevent.stop="enterPanelComponentDrag(component, child, $event)"
                  @dragover.prevent.stop="enterPanelComponentDrag(component, child, $event)"
                  @drop.prevent.stop="dropPanelComponentDrag(component, child, $event)"
                  @dragend.stop="endPanelComponentDrag"
                >
                  <el-button
                    v-if="(child.type === 'BUTTON' || isQueryControlComponent(child)) && selectedId === child.id"
                    class="component-floating-delete"
                    link
                    type="danger"
                    @click.stop="removeComponent(child.id)"
                  >
                    <el-icon><Delete /></el-icon>
                  </el-button>
                  <div v-if="child.type !== 'BUTTON' && !isQueryControlComponent(child)" class="panel-child-head">
                    <el-icon><component :is="componentIcon(child)" /></el-icon>
                    <span>{{ child.title || componentName(child.type) }}</span>
                    <el-button link type="danger" @click.stop="removeComponent(child.id)">
                      <el-icon><Delete /></el-icon>
                    </el-button>
                  </div>
                  <div class="panel-child-body">
                    <div v-if="child.type === 'TEXT'" class="text-preview">{{ child.text || '文本标题' }}</div>
                    <div
                      v-else-if="isQueryControlComponent(child)"
                      class="query-control-preview query-control-preview--real"
                      @mousedown.stop="selectComponent(child.id)"
                      @click.stop
                    >
                      <template v-if="queryControlFilter(child)">
                        <div class="query-control-preview-label">
                          <span>{{ queryControlFilter(child).filterLabel }}</span>
                          <em v-if="queryControlFilter(child).requiredFlag === 1">*</em>
                        </div>
                        <el-checkbox-group
                          v-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(child)) === 'BUTTON'"
                          v-model="previewParams[queryControlParamKey(child)]"
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        >
                          <el-checkbox-button
                            v-for="dimension in previewDimensionSelectorItems(queryControlFilter(child))"
                            :key="dimension.dimensionCode"
                            :value="dimension.dimensionCode"
                          >
                            {{ dimension.dimensionLabel }}
                          </el-checkbox-button>
                        </el-checkbox-group>
                        <el-checkbox-group
                          v-else-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(child)) === 'CHECKBOX'"
                          v-model="previewParams[queryControlParamKey(child)]"
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        >
                          <el-checkbox
                            v-for="dimension in previewDimensionSelectorItems(queryControlFilter(child))"
                            :key="dimension.dimensionCode"
                            :value="dimension.dimensionCode"
                          >
                            {{ dimension.dimensionLabel }}
                          </el-checkbox>
                        </el-checkbox-group>
                        <el-select
                          v-else-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR'"
                          v-model="previewParams[queryControlParamKey(child)]"
                          multiple
                          filterable
                          clearable
                          :placeholder="queryControlFilter(child).filterLabel || '选择分析维度'"
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        >
                          <el-option
                            v-for="dimension in previewDimensionSelectorItems(queryControlFilter(child))"
                            :key="dimension.dimensionCode"
                            :label="dimension.dimensionLabel"
                            :value="dimension.dimensionCode"
                          />
                        </el-select>
                        <el-date-picker
                          v-else-if="queryControlFilter(child).componentType === 'DATE'"
                          v-model="previewParams[queryControlParamKey(child)]"
                          type="date"
                          value-format="YYYY-MM-DD"
                          placeholder="选择日期"
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        />
                        <el-date-picker
                          v-else-if="queryControlFilter(child).componentType === 'DATE_RANGE'"
                          v-model="previewParams[queryControlParamKey(child)]"
                          class="query-date-range-picker"
                          type="daterange"
                          value-format="YYYY-MM-DD"
                          range-separator="至"
                          start-placeholder="开始日期"
                          end-placeholder="结束日期"
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        />
                        <el-select
                          v-else-if="queryControlFilter(child).componentType === 'SELECT'"
                          v-model="previewParams[queryControlParamKey(child)]"
                          :multiple="isMultipleFilter(queryControlFilter(child))"
                          filterable
                          clearable
                          :placeholder="queryControlFilter(child).filterLabel"
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        >
                          <el-option v-for="option in filterOptions(queryControlFilter(child))" :key="option.value" :label="option.label" :value="option.value" />
                        </el-select>
                        <el-tree-select
                          v-else-if="queryControlFilter(child).componentType === 'TREE_SELECT'"
                          v-model="previewParams[queryControlParamKey(child)]"
                          :data="filterTreeOptions(queryControlFilter(child))"
                          :props="treeSelectProps"
                          :multiple="isMultipleFilter(queryControlFilter(child))"
                          filterable
                          clearable
                          check-strictly
                          node-key="value"
                          :render-after-expand="false"
                          :placeholder="queryControlFilter(child).filterLabel"
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        />
                        <el-input
                          v-else
                          v-model="previewParams[queryControlParamKey(child)]"
                          :placeholder="queryControlFilter(child).filterLabel"
                          clearable
                          @change="onPreviewParamChange(queryControlFilter(child))"
                        />
                      </template>
                      <div v-else class="hint">未绑定查询字段</div>
                    </div>
                    <div v-else-if="child.type === 'QUERY_FILTERS'" class="query-filters-preview">
                      <div v-if="filters.length" class="query-filters-preview-grid">
                        <div v-for="filter in filters" :key="filter.uid || filter.filterCode" class="query-filter-preview-item" :style="{ gridColumn: `span ${Math.max(3, Math.min(Number(filter.w) || 3, 12))}` }">
                          <span>{{ filter.filterLabel || resolveFieldLabel(filter.fieldName) || '查询条件' }}</span>
                          <small>{{ filterComponentName(filter.componentType) }}</small>
                        </div>
                      </div>
                      <div v-else class="hint">当前报表未配置查询条件</div>
                    </div>
                    <div v-else-if="child.type === 'METRIC_CARD'" class="metric-preview compact">
                      <div class="metric-preview-main">
                        <div class="metric-card-icon">
                          <el-icon><component :is="metricCardIcon(child)" /></el-icon>
                        </div>
                        <div>
                          <span>{{ metricPreviewValue(child) }}</span>
                          <small>{{ metricCardPreviewText(child) }}</small>
                        </div>
                      </div>
                    </div>
                    <div v-else-if="child.type === 'BUTTON'" class="button-component-preview" :style="{ justifyContent: buttonAlign(child.align) }">
                      <el-button :type="child.buttonType || 'primary'" :size="child.buttonSize || 'default'" @click.stop="handleDesignerButtonAction(child)">
                        <el-icon v-if="child.iconName"><component :is="componentIcon(child)" /></el-icon>
                        <span>{{ child.text || child.title || '查询' }}</span>
                      </el-button>
                    </div>
                    <div v-else-if="child.type === 'TABLE'" class="table-preview table-preview-scroll">
                      <div v-if="runtimeDesignerTableColumns(child).length" class="designer-table-preview">
                        <div
                          v-for="column in runtimeDesignerTableColumns(child)"
                          :key="column.fieldName"
                          class="designer-table-th"
                          :style="{ minWidth: `${column.width || 140}px`, textAlign: column.align || 'left' }"
                          @click.stop="selectTableColumn(child, column)"
                        >
                          {{ column.columnLabel || resolveFieldLabel(column.fieldName) }}
                        </div>
                      </div>
                      <div v-if="!child.fields.length" class="hint">拖入展示字段</div>
                    </div>
                    <div v-else-if="child.type === 'ANALYSIS_TABLE'" class="table-preview analysis-table-preview">
                      <div class="designer-table-preview">
                        <div
                          v-for="dimension in selectedAnalysisDimensions(child)"
                          :key="dimension.dimensionCode"
                          class="designer-table-th"
                          :style="{ minWidth: `${analysisColumnWidth(child, analysisDimensionColumnKey(dimension.dimensionCode), 160)}px` }"
                          @click.stop="selectAnalysisColumn(child, analysisDimensionColumnKey(dimension.dimensionCode))"
                        >
                          {{ dimension.dimensionLabel }}
                        </div>
                        <div
                          v-for="metric in analysisMetricFields(child)"
                          :key="metric.uid || metric.fieldName"
                          class="designer-table-th"
                          :style="{ minWidth: `${analysisColumnWidth(child, analysisMetricColumnKey(child, metric), 120)}px` }"
                          @click.stop="selectAnalysisColumn(child, analysisMetricColumnKey(child, metric))"
                        >
                          {{ metric.label || resolveFieldLabel(metric.fieldName) }}
                        </div>
                      </div>
                      <div v-if="!selectedAnalysisDimensions(child).length" class="hint">请选择分析维度</div>
                      <div v-if="!analysisMetricFields(child).length" class="hint">请选择分析指标</div>
                    </div>
                    <div v-else-if="isChart(child)" class="chart-preview" :style="chartCanvasStyle(child, { design: true })">
                      <el-icon><component :is="componentIcon(child)" /></el-icon>
                      <span>{{ chartPreviewText(child) }}</span>
                    </div>
                    <div v-else class="hint">{{ componentName(child.type) }}</div>
                  </div>
                </div>
              </div>
              <div v-else-if="component.type === 'BUTTON'" class="button-component-preview" :style="{ justifyContent: buttonAlign(component.align) }">
                <el-button
                  :type="component.buttonType || 'primary'"
                  :size="component.buttonSize || 'default'"
                  @click.stop="handleDesignerButtonAction(component)"
                >
                  <el-icon v-if="component.iconName"><component :is="componentIcon(component)" /></el-icon>
                  <span>{{ component.text || component.title || '查询' }}</span>
                </el-button>
              </div>
              <div v-else-if="component.type === 'TABLE'" class="table-preview table-preview-scroll">
                <div v-if="runtimeDesignerTableColumns(component).length" class="designer-table-preview">
                  <div
                    v-for="(column, columnIndex) in runtimeDesignerTableColumns(component)"
                    :key="column.fieldName"
                    class="designer-table-th"
                    :class="{
                      active: isSelectedTableColumn(component, column),
                      dragging: isDraggingTableColumn(component, column),
                      'drag-over': isTableColumnDragOver(component, column)
                    }"
                    :style="{ minWidth: `${column.width || 140}px`, textAlign: column.align || 'left' }"
                    draggable="true"
                    @click.stop="selectTableColumn(component, column)"
                    @dragstart.stop="startTableColumnDrag(component, columnIndex)"
                    @dragenter.prevent.stop="enterTableColumnDrag(component, columnIndex)"
                    @dragover.prevent.stop="enterTableColumnDrag(component, columnIndex)"
                    @drop.prevent.stop="dropTableColumnDrag(component, columnIndex)"
                    @dragend.stop="endTableColumnDrag"
                  >
                    {{ column.columnLabel || resolveFieldLabel(column.fieldName) }}
                  </div>
                </div>
                <div v-if="!component.fields.length" class="hint">拖入展示字段</div>
              </div>
              <div v-else-if="component.type === 'DIMENSION_SELECTOR'" class="analysis-preview">
                <div class="analysis-preview-title">{{ analysisSelectorPreviewText(component) }}</div>
                <el-select
                  v-if="dimensionSelectorComponentStyle(component) === 'SELECT'"
                  :model-value="selectedAnalysisDimensionCodes(component)"
                  multiple
                  placeholder="选择分析维度"
                  @change="value => setAnalysisDimensionSelection(component, value)"
                >
                  <el-option
                    v-for="dimension in analysisDimensionsForSelectorComponent(component)"
                    :key="dimension.dimensionCode"
                    :label="dimension.dimensionLabel"
                    :value="dimension.dimensionCode"
                  />
                </el-select>
                <el-checkbox-group
                  v-else-if="dimensionSelectorComponentStyle(component) === 'CHECKBOX'"
                  :model-value="selectedAnalysisDimensionCodes(component)"
                  @change="value => setAnalysisDimensionSelection(component, value)"
                >
                  <el-checkbox
                    v-for="dimension in analysisDimensionsForSelectorComponent(component)"
                    :key="dimension.dimensionCode"
                    :value="dimension.dimensionCode"
                  >
                    {{ dimension.dimensionLabel }}
                  </el-checkbox>
                </el-checkbox-group>
                <div v-else class="analysis-dimension-choice-list">
                  <button
                    v-for="dimension in analysisDimensionsForSelectorComponent(component)"
                    :key="dimension.dimensionCode"
                    type="button"
                    class="analysis-dimension-choice"
                    :class="{ active: selectedAnalysisDimensionCodes(component).includes(dimension.dimensionCode) }"
                    @click.stop="toggleAnalysisDimension(component, dimension.dimensionCode)"
                  >
                    {{ dimension.dimensionLabel }}
                  </button>
                </div>
              </div>
              <div v-else-if="component.type === 'ANALYSIS_TABLE'" class="table-preview analysis-table-preview">
                <div class="designer-table-preview">
                  <div
                    v-for="dimension in selectedAnalysisDimensions(component)"
                    :key="dimension.dimensionCode"
                    class="designer-table-th"
                    :class="{ active: isSelectedAnalysisColumn(component, analysisDimensionColumnKey(dimension.dimensionCode)) }"
                    :style="{ minWidth: `${analysisColumnWidth(component, analysisDimensionColumnKey(dimension.dimensionCode), 160)}px` }"
                    @click.stop="selectAnalysisColumn(component, analysisDimensionColumnKey(dimension.dimensionCode))"
                  >
                    {{ dimension.dimensionLabel }}
                  </div>
                  <div
                    v-for="metric in analysisMetricFields(component)"
                    :key="metric.uid || metric.fieldName"
                    class="designer-table-th"
                    :class="{ active: isSelectedAnalysisColumn(component, analysisMetricColumnKey(component, metric)) }"
                    :style="{ minWidth: `${analysisColumnWidth(component, analysisMetricColumnKey(component, metric), 120)}px` }"
                    @click.stop="selectAnalysisColumn(component, analysisMetricColumnKey(component, metric))"
                  >
                    {{ metric.label || resolveFieldLabel(metric.fieldName) }}
                  </div>
                </div>
                <div v-if="!selectedAnalysisDimensions(component).length" class="hint">请选择分析维度</div>
                <div v-if="!analysisMetricFields(component).length" class="hint">请选择分析指标</div>
              </div>
              <div v-else class="chart-preview" :style="chartCanvasStyle(component, { design: true })">
                <el-icon><component :is="componentIcon(component)" /></el-icon>
                <span>{{ chartPreviewText(component) }}</span>
              </div>
            </div>
          </div>
        </div>
        </section>
      </main>

      <aside class="designer-panel right-panel">
        <template v-if="selectedFilter">
          <div class="panel-title">查询条件属性</div>
          <el-form label-width="86px">
            <el-form-item label="绑定字段">
              <el-select v-model="selectedFilter.fieldName" filterable placeholder="选择字段" :disabled="isDimensionSelectorFilter(selectedFilter)" @change="syncFilterField(selectedFilter)">
                <el-option v-for="field in filterFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
              </el-select>
            </el-form-item>
            <el-form-item label="条件名称">
              <el-input v-model="selectedFilter.filterLabel" />
            </el-form-item>
            <el-form-item v-if="!isDimensionSelectorFilter(selectedFilter)" label="操作符">
              <el-select v-model="selectedFilter.operatorCode">
                <el-option label="等于" value="EQ" />
                <el-option label="包含" value="LIKE" />
                <el-option label="任一匹配" value="IN" />
                <el-option label="区间" value="BETWEEN" />
                <el-option label="大于等于" value="GE" />
                <el-option label="小于等于" value="LE" />
                <el-option label="大于" value="GT" />
                <el-option label="小于" value="LT" />
              </el-select>
            </el-form-item>
            <el-form-item label="组件">
              <el-select v-model="selectedFilter.componentType" @change="onFilterComponentChange(selectedFilter)">
                <el-option label="输入框" value="INPUT" />
                <el-option label="日期" value="DATE" />
                <el-option label="日期范围" value="DATE_RANGE" />
                <el-option label="下拉框" value="SELECT" />
                <el-option label="树形选择" value="TREE_SELECT" />
                <el-option label="维度选择" value="DIMENSION_SELECTOR" />
              </el-select>
            </el-form-item>
            <template v-if="isDateFilter(selectedFilter)">
              <el-form-item v-if="selectedFilter.componentType === 'DATE'" label="默认日期">
                <el-select v-model="selectedFilter.defaultValue" clearable placeholder="无默认值">
                  <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <template v-else>
                <el-form-item label="默认开始">
                  <el-select
                    :model-value="dateRangeDefaultPart(selectedFilter, 'start')"
                    clearable
                    placeholder="无默认值"
                    @change="value => setDateRangeDefaultPart(selectedFilter, 'start', value)"
                  >
                    <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                  </el-select>
                </el-form-item>
                <el-form-item label="默认结束">
                  <el-select
                    :model-value="dateRangeDefaultPart(selectedFilter, 'end')"
                    clearable
                    placeholder="无默认值"
                    @change="value => setDateRangeDefaultPart(selectedFilter, 'end', value)"
                  >
                    <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                  </el-select>
                </el-form-item>
              </template>
            </template>
            <template v-if="isDimensionSelectorFilter(selectedFilter)">
              <el-form-item label="展示样式">
                <el-select
                  :model-value="dimensionSelectorDisplayStyle(selectedFilter)"
                  @change="value => setDimensionSelectorDisplayStyle(selectedFilter, value)"
                >
                  <el-option label="按钮" value="BUTTON" />
                  <el-option label="Checkbox" value="CHECKBOX" />
                  <el-option label="下拉列表" value="SELECT" />
                </el-select>
              </el-form-item>
              <div class="table-prop-group">
                <div class="table-prop-group-title">
                  <span>维度字段</span>
                  <el-button link type="primary" @click="addDimensionSelectorFilterField(selectedFilter)">添加维度</el-button>
                </div>
                <div class="metric-item-panel">
                  <div v-for="(fieldName, fieldIndex) in selectedFilter.dimensionFields || []" :key="fieldName" class="metric-item-row dimension-field-row">
                    <div class="metric-item-head">
                      <span class="metric-item-index">{{ fieldIndex + 1 }}</span>
                      <strong>{{ dimensionSelectorAlias(selectedFilter, fieldName) || resolveFieldLabel(fieldName) || '未选择字段' }}</strong>
                      <div class="metric-item-actions dimension-field-actions">
                        <el-button
                          link
                          type="primary"
                          :disabled="!canMoveDimensionSelectorFilterField(selectedFilter, fieldIndex, -1)"
                          @click="moveDimensionSelectorFilterField(selectedFilter, fieldIndex, -1)"
                        >
                          上移
                        </el-button>
                        <el-button
                          link
                          type="primary"
                          :disabled="!canMoveDimensionSelectorFilterField(selectedFilter, fieldIndex, 1)"
                          @click="moveDimensionSelectorFilterField(selectedFilter, fieldIndex, 1)"
                        >
                          下移
                        </el-button>
                        <el-button link type="danger" @click="removeDimensionSelectorFilterField(selectedFilter, fieldName)">删除</el-button>
                      </div>
                    </div>
                    <el-form-item label="字段">
                      <el-select
                        :model-value="fieldName"
                        filterable
                        clearable
                        placeholder="选择维度字段"
                        @change="value => setDimensionSelectorFilterField(selectedFilter, fieldName, value)"
                      >
                        <el-option v-for="field in dimensionFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                      </el-select>
                    </el-form-item>
                    <el-form-item label="中文列名">
                      <el-input
                        :model-value="dimensionSelectorAlias(selectedFilter, fieldName)"
                        placeholder="显示用列名"
                        clearable
                        @input="setDimensionSelectorAlias(selectedFilter, fieldName, $event)"
                      />
                    </el-form-item>
                    <el-form-item label="格式">
                      <el-select
                        :model-value="dimensionSelectorFormat(selectedFilter, fieldName)"
                        placeholder="维度格式"
                        @change="setDimensionSelectorFormat(selectedFilter, fieldName, $event)"
                      >
                        <el-option v-for="option in dimensionFormatOptions" :key="option.value" :label="option.label" :value="option.value" />
                      </el-select>
                    </el-form-item>
                    <el-form-item label="默认选择">
                      <el-switch
                        :model-value="isDimensionSelectorFieldDefaultSelected(selectedFilter, fieldName)"
                        :active-value="true"
                        :inactive-value="false"
                          @change="value => setDimensionSelectorFieldDefaultSelected(selectedFilter, fieldName, value)"
                      />
                    </el-form-item>
                  </div>
                </div>
              </div>
            </template>
            <template v-if="isOptionFilter(selectedFilter)">
              <el-form-item label="选项来源">
                <el-radio-group v-model="selectedFilter.optionSource" @change="syncFilterOptionConfig(selectedFilter)">
                  <el-radio-button label="DIM">码表</el-radio-button>
                  <el-radio-button v-if="selectedFilter.componentType === 'SELECT'" label="STATIC">手工</el-radio-button>
                </el-radio-group>
              </el-form-item>
              <el-form-item label="多选">
                <el-switch
                  v-model="selectedFilter.multiple"
                  :active-value="true"
                  :inactive-value="false"
                  @change="onFilterMultipleChange(selectedFilter)"
                />
              </el-form-item>
              <template v-if="selectedFilter.componentType === 'SELECT'">
                <el-form-item label="分页加载">
                  <el-switch
                    v-model="selectedFilter.optionPageEnabled"
                    :active-value="true"
                    :inactive-value="false"
                    @change="syncFilterOptionConfig(selectedFilter)"
                  />
                </el-form-item>
                <el-form-item v-if="selectedFilter.optionPageEnabled" label="分页数量">
                  <el-input-number
                    v-model="selectedFilter.optionPageSize"
                    :min="10"
                    :max="1000"
                    :step="10"
                    @change="syncFilterOptionConfig(selectedFilter)"
                  />
                </el-form-item>
              </template>
              <template v-if="selectedFilter.optionSource === 'DIM'">
                <el-form-item label="码表">
                  <el-select
                    v-model="selectedFilter.dimId"
                    filterable
                    remote
                    clearable
                    reserve-keyword
                    placeholder="搜索码表"
                    :remote-method="searchDimDefines"
                    :loading="dimLoading"
                    @visible-change="visible => visible && ensureDimDefines()"
                    @change="onFilterDimChange(selectedFilter)"
                  >
                    <el-option v-for="dim in dimDefines" :key="dim.dimId" :label="dim.dimName" :value="dim.dimId">
                      <span>{{ dim.dimName }}</span>
                      <small class="dim-option-code">ID {{ dim.dimId }}</small>
                    </el-option>
                  </el-select>
                </el-form-item>
                <el-form-item v-if="selectedFilter.componentType === 'SELECT'" label="开启级联">
                  <el-switch
                    v-model="selectedFilter.cascadeEnabled"
                    :active-value="true"
                    :inactive-value="false"
                    :disabled="!filterCascadeAvailable(selectedFilter)"
                    @change="value => onFilterCascadeChange(selectedFilter, value)"
                  />
                  <div v-if="selectedFilter.dimId && !filterCascadeAvailable(selectedFilter)" class="form-tip">
                    当前码表未配置父级关联字段，不能开启级联。
                  </div>
                </el-form-item>
                <template v-if="selectedFilter.componentType === 'SELECT' && selectedFilter.cascadeEnabled && filterCascadeAvailable(selectedFilter)">
                  <el-form-item label="上级下拉">
                    <el-select
                      v-model="selectedFilter.parentFilterCode"
                      clearable
                      filterable
                      placeholder="选择上级下拉"
                      @change="syncFilterOptionConfig(selectedFilter)"
                    >
                      <el-option
                        v-for="filter in cascadeParentFilterCandidates(selectedFilter)"
                        :key="filter.filterCode || filter.fieldName"
                        :label="filter.filterLabel || resolveFieldLabel(filter.fieldName)"
                        :value="filter.filterCode || filter.fieldName"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item label="级联字段">
                    <el-select
                      v-model="selectedFilter.cascadeField"
                      placeholder="选择级联字段"
                      @change="syncFilterOptionConfig(selectedFilter)"
                    >
                      <el-option
                        v-for="field in cascadeFieldOptions(selectedFilter)"
                        :key="field.value"
                        :label="field.label"
                        :value="field.value"
                      />
                    </el-select>
                  </el-form-item>
                </template>
              </template>
              <el-form-item v-else-if="selectedFilter.componentType === 'SELECT'" label="选项">
                <el-input
                  v-model="selectedFilter.optionText"
                  type="textarea"
                  :rows="4"
                  placeholder="每行一个；可写 值=显示名"
                  @input="syncFilterOptionConfig(selectedFilter)"
                />
              </el-form-item>
            </template>
            <el-form-item label="宽度">
              <el-input-number v-model="selectedFilter.w" :min="3" :max="12" />
            </el-form-item>
            <el-form-item label="必填">
              <el-switch v-model="selectedFilter.requiredFlag" :active-value="1" :inactive-value="0" />
            </el-form-item>
            <el-form-item>
              <el-button type="danger" plain @click="removeSelectedFilter">删除条件</el-button>
            </el-form-item>
          </el-form>
        </template>
        <template v-else-if="selectedComponent">
          <div class="panel-title">{{ selectedColumn ? '明细列属性' : selectedAnalysisColumn ? '分析列属性' : selectedComponent.type === 'TABLE' ? '明细表格属性' : '属性配置' }}</div>
          <el-form label-width="86px">
            <template v-if="selectedColumn">
              <el-form-item label="所属表格">
                <el-input :model-value="selectedComponent.title" disabled />
              </el-form-item>
              <el-form-item label="绑定字段">
                <el-input :model-value="selectedColumn.fieldName" disabled />
              </el-form-item>
              <el-form-item label="列名">
                <el-input v-model="selectedColumn.columnLabel" />
              </el-form-item>
              <el-form-item label="格式化">
                <el-select v-model="selectedColumn.formatPattern" placeholder="原值" clearable>
                  <el-option v-for="option in columnFormatOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <el-form-item label="敏感">
                <el-switch
                  v-model="selectedColumn.sensitiveFlag"
                  :active-value="1"
                  :inactive-value="0"
                  @change="syncColumnMaskPattern(selectedColumn)"
                />
              </el-form-item>
              <el-form-item v-if="selectedColumn.sensitiveFlag === 1" label="脱敏方式">
                <el-select v-model="selectedColumn.maskPattern" placeholder="请选择">
                  <el-option v-for="option in maskPatternOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <el-form-item label="列宽">
                <el-input-number v-model="selectedColumn.width" :min="80" :max="420" :step="10" />
              </el-form-item>
              <el-form-item label="对齐">
                <el-segmented v-model="selectedColumn.align" :options="alignOptions" />
              </el-form-item>
              <el-form-item>
                <div class="column-action-row">
                  <el-button @click="moveSelectedColumn(-1)">上移</el-button>
                  <el-button @click="moveSelectedColumn(1)">下移</el-button>
                  <el-button type="danger" plain @click="removeSelectedColumn">删除列</el-button>
                </div>
              </el-form-item>
            </template>
            <template v-else-if="selectedAnalysisColumn">
              <el-form-item label="所属表格">
                <el-input :model-value="selectedComponent.title" disabled />
              </el-form-item>
              <el-form-item label="列类型">
                <el-input :model-value="selectedAnalysisColumn.type === 'DIMENSION' ? '维度列' : '指标列'" disabled />
              </el-form-item>
              <el-form-item label="绑定字段">
                <el-input :model-value="selectedAnalysisColumn.fieldName" disabled />
              </el-form-item>
              <el-form-item label="列名">
                <el-input
                  v-if="selectedAnalysisColumn.type === 'METRIC'"
                  :model-value="selectedAnalysisColumn.label"
                  placeholder="显示用列名"
                  clearable
                  @input="value => setAnalysisMetricColumnLabel(selectedComponent, selectedAnalysisColumn, value)"
                />
                <el-input v-else :model-value="selectedAnalysisColumn.label" disabled />
              </el-form-item>
              <el-form-item label="列宽">
                <el-input-number
                  :model-value="analysisColumnWidth(selectedComponent, selectedAnalysisColumn.key, selectedAnalysisColumn.type === 'DIMENSION' ? 160 : 120)"
                  :min="80"
                  :max="520"
                  :step="10"
                  @change="value => setAnalysisColumnWidth(selectedComponent, selectedAnalysisColumn, value)"
                />
              </el-form-item>
              <el-form-item v-if="selectedAnalysisColumn.type === 'METRIC'" label="允许下钻">
                <el-switch
                  :model-value="analysisColumnDrillEnabled(selectedComponent, selectedAnalysisColumn)"
                  @change="value => setAnalysisColumnDrillEnabled(selectedComponent, selectedAnalysisColumn, value)"
                />
              </el-form-item>
              <el-form-item
                v-if="selectedAnalysisColumn.type === 'METRIC' && analysisColumnDrillEnabled(selectedComponent, selectedAnalysisColumn)"
                label="下钻明细数据集"
              >
                <el-select
                  :model-value="selectedAnalysisColumn.metric?.drillDatasetCode || ''"
                  filterable
                  clearable
                  placeholder="默认使用当前分析数据集"
                  @visible-change="visible => visible && ensureDatasetOptions()"
                  @change="value => setAnalysisColumnDrillDataset(selectedComponent, selectedAnalysisColumn, value)"
                >
                  <el-option label="默认使用当前分析数据集" value="" />
                  <el-option
                    v-for="dataset in detailDatasetOptions"
                    :key="dataset.datasetCode"
                    :label="`${dataset.datasetName || dataset.datasetCode}（${dataset.datasetCode}）`"
                    :value="dataset.datasetCode"
                  />
                </el-select>
              </el-form-item>
              <el-form-item v-if="selectedAnalysisColumn.type === 'METRIC' && analysisColumnDrillEnabled(selectedComponent, selectedAnalysisColumn)" label="下钻列">
                <el-button type="primary" plain @click="openDrillColumnConfig(selectedComponent, selectedAnalysisColumn)">配置下钻列</el-button>
                <span class="inline-count-tip">{{ analysisMetricDrillColumnCount(selectedAnalysisColumn.metric) }} 列</span>
              </el-form-item>
              <div class="field-tip">
                {{ selectedAnalysisColumn.type === 'METRIC' ? '下钻会使用当前行的维度值过滤所选明细数据集。' : '维度列仅作为分组展示，不支持配置下钻。' }}
              </div>
            </template>
            <template v-else>
              <el-form-item v-if="canUseComponentDataset(selectedComponent)" label="数据集">
                <el-select
                  v-model="selectedComponent.datasetCode"
                  filterable
                  clearable
                  placeholder="继承报表数据集"
                  @visible-change="visible => visible && ensureDatasetOptions()"
                  @change="onComponentDatasetChange(selectedComponent)"
                >
                  <el-option label="继承报表数据集" value="" />
                  <el-option
                    v-for="dataset in datasetOptions"
                    :key="dataset.datasetCode"
                    :label="`${dataset.datasetName || dataset.datasetCode}（${dataset.datasetCode}）`"
                    :value="dataset.datasetCode"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="组件上边距">
                <el-input-number v-model="selectedComponent.marginTop" :min="0" :max="96" :step="4" @change="onComponentMarginChange(selectedComponent)" />
              </el-form-item>
              <el-form-item label="组件下边距">
                <el-input-number v-model="selectedComponent.marginBottom" :min="0" :max="96" :step="4" @change="onComponentMarginChange(selectedComponent)" />
              </el-form-item>
              <template v-if="selectedComponent.type === 'TABLE'">
                <div class="table-prop-group">
                  <div class="table-prop-group-title">表格设置</div>
                  <el-form-item label="标题">
                    <el-input v-model="selectedComponent.title" />
                  </el-form-item>
                  <el-form-item label="分页条数">
                    <el-input-number v-model="selectedComponent.pageSize" :min="5" :max="200" :step="5" />
                  </el-form-item>
                  <el-form-item label="画布宽度">
                    <el-input-number v-model="selectedComponent.w" :min="2" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                  </el-form-item>
                <el-form-item label="高度(px)">
                  <el-input-number
                    v-model="selectedComponent.heightPx"
                    :min="componentMinHeightPx(selectedComponent)"
                    :max="1600"
                    :step="8"
                    @change="onComponentSizeChange(selectedComponent)"
                  />
                </el-form-item>
                </div>
                <div class="table-prop-group">
                  <div class="table-prop-group-title">
                    <span>列管理</span>
                    <small>{{ selectedComponent.columns.length }} 列</small>
                  </div>
                  <div class="table-field-picker">
                    <div class="picker-head">
                      <span>可添加字段</span>
                      <small>{{ filteredAvailableTableFields.length }} 个</small>
                    </div>
                    <el-input v-model="tableFieldKeyword" placeholder="搜索字段名称或编码" clearable />
                    <div class="available-field-list">
                      <button
                        v-for="field in filteredAvailableTableFields"
                        :key="field.fieldName"
                        type="button"
                        class="available-field-item"
                        @click="addTableField(field.fieldName)"
                      >
                        <span>{{ displayFieldTitle(field) }}</span>
                        <small v-if="shouldShowFieldCode(displayFieldTitle(field), field.fieldName)">{{ field.fieldName }}</small>
                        <em>添加</em>
                      </button>
                      <div v-if="!filteredAvailableTableFields.length" class="empty-field-tip">没有可添加字段</div>
                    </div>
                    <el-button
                      v-if="filteredAvailableTableFields.length"
                      type="primary"
                      plain
                      style="width: 100%"
                      @click="addFilteredTableFields"
                    >
                      添加当前筛选字段
                    </el-button>
                  </div>
                  <div class="selected-column-panel">
                    <div class="picker-head">
                      <span>已选列</span>
                    </div>
                    <div class="selected-column-list">
                      <button
                        v-for="(column, columnIndex) in selectedComponent.columns"
                        :key="column.fieldName"
                        type="button"
                        class="selected-column-item"
                        :class="{ active: isSelectedTableColumn(selectedComponent, column) }"
                      >
                        <b>{{ columnIndex + 1 }}</b>
                        <span>
                          <strong>{{ columnDisplayTitle(column) }}</strong>
                          <small v-if="shouldShowFieldCode(columnDisplayTitle(column), column.fieldName)">{{ column.fieldName }}</small>
                        </span>
                        <i class="column-list-actions">
                          <em @click.stop="moveTableColumn(columnIndex, -1)">上移</em>
                          <em @click.stop="moveTableColumn(columnIndex, 1)">下移</em>
                          <em class="danger" @click.stop="removeTableColumn(column)">删除</em>
                        </i>
                      </button>
                    </div>
                  </div>
                </div>
              </template>
              <template v-else-if="selectedComponent.type === 'DIMENSION_SELECTOR'">
                <el-form-item label="标题">
                  <el-input v-model="selectedComponent.title" />
                </el-form-item>
                <el-form-item label="绑定分析">
                  <el-select v-model="selectedComponent.analysisCodes" multiple filterable placeholder="选择分析表格">
                    <el-option
                      v-for="component in analysisTableComponents"
                      :key="component.analysisCode"
                      :label="component.title || component.analysisCode"
                      :value="component.analysisCode"
                    />
                  </el-select>
                </el-form-item>
                <div class="table-prop-group">
                  <div class="table-prop-group-title">
                    <span>维度字段</span>
                    <el-button link type="primary" @click="addDimensionSelectorComponentField(selectedComponent)">添加维度</el-button>
                  </div>
                  <div class="metric-item-panel">
                    <div v-for="(fieldName, fieldIndex) in selectedComponent.dimensionFields || []" :key="fieldName" class="metric-item-row dimension-field-row">
                      <div class="metric-item-head">
                        <span class="metric-item-index">{{ fieldIndex + 1 }}</span>
                        <strong>{{ dimensionSelectorAlias(selectedComponent, fieldName) || resolveFieldLabel(fieldName) || '未选择字段' }}</strong>
                        <div class="metric-item-actions dimension-field-actions">
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveDimensionSelectorComponentField(selectedComponent, fieldIndex, -1)"
                            @click="moveDimensionSelectorComponentField(selectedComponent, fieldIndex, -1)"
                          >
                            上移
                          </el-button>
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveDimensionSelectorComponentField(selectedComponent, fieldIndex, 1)"
                            @click="moveDimensionSelectorComponentField(selectedComponent, fieldIndex, 1)"
                          >
                            下移
                          </el-button>
                          <el-button link type="danger" @click="removeDimensionSelectorComponentField(selectedComponent, fieldName)">删除</el-button>
                        </div>
                      </div>
                      <el-form-item label="字段">
                        <el-select
                          :model-value="fieldName"
                          filterable
                          clearable
                          placeholder="选择维度字段"
                          @change="value => setDimensionSelectorComponentField(selectedComponent, fieldName, value)"
                        >
                          <el-option v-for="field in dimensionFieldsForComponent(selectedComponent)" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                        </el-select>
                      </el-form-item>
                      <el-form-item label="中文列名">
                        <el-input
                          :model-value="dimensionSelectorAlias(selectedComponent, fieldName)"
                          placeholder="显示用列名"
                          clearable
                          @input="setDimensionSelectorAlias(selectedComponent, fieldName, $event)"
                        />
                      </el-form-item>
                      <el-form-item label="格式">
                        <el-select
                          :model-value="dimensionSelectorFormat(selectedComponent, fieldName)"
                          placeholder="维度格式"
                          @change="setDimensionSelectorFormat(selectedComponent, fieldName, $event)"
                        >
                          <el-option v-for="option in dimensionFormatOptions" :key="option.value" :label="option.label" :value="option.value" />
                        </el-select>
                      </el-form-item>
                      <el-form-item label="默认选择">
                        <el-switch
                          :model-value="isDimensionSelectorFieldDefaultSelected(selectedComponent, fieldName)"
                          :active-value="true"
                          :inactive-value="false"
                          @change="value => setDimensionSelectorFieldDefaultSelected(selectedComponent, fieldName, value)"
                        />
                      </el-form-item>
                    </div>
                  </div>
                </div>
                <el-form-item label="样式">
                  <el-select v-model="selectedComponent.style">
                    <el-option label="按钮" value="BUTTON" />
                    <el-option label="Checkbox" value="CHECKBOX" />
                    <el-option label="下拉列表" value="SELECT" />
                  </el-select>
                </el-form-item>
                <el-form-item label="画布宽度">
                  <el-input-number v-model="selectedComponent.w" :min="2" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
                <el-form-item label="高度(px)">
                  <el-input-number v-model="selectedComponent.heightPx" :min="componentMinHeightPx(selectedComponent)" :max="240" :step="8" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
              </template>
              <template v-else-if="selectedComponent.type === 'ANALYSIS_TABLE'">
                <el-form-item label="标题">
                  <el-input v-model="selectedComponent.title" />
                </el-form-item>
                <el-form-item label="视图编码">
                  <el-input v-model="selectedComponent.analysisCode" />
                </el-form-item>
                <el-form-item label="联动维度">
                  <el-select v-model="selectedComponent.dimensionSelectorId" filterable clearable placeholder="选择查询条件中的维度选择" @change="syncAnalysisTableConfig(selectedComponent)">
                    <el-option
                      v-for="filter in dimensionSelectorFilters"
                      :key="filter.uid"
                      :label="filter.filterLabel || filter.filterCode"
                      :value="filter.filterCode"
                    />
                  </el-select>
                </el-form-item>
                <div class="table-prop-group">
                  <div class="table-prop-group-title">
                    <span>指标列</span>
                    <el-button link type="primary" @click="addAnalysisMetricItem(selectedComponent)">添加指标</el-button>
                  </div>
                  <div class="metric-item-panel">
                    <div v-for="(metric, metricIndex) in selectedComponent.metrics || []" :key="metric.uid" class="metric-item-row">
                      <div class="metric-item-head">
                        <span class="metric-item-index">{{ metricIndex + 1 }}</span>
                        <strong>{{ metric.label || resolveFieldLabel(metric.fieldName) || '未选择指标' }}</strong>
                        <div class="metric-item-actions">
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveAnalysisMetricItem(selectedComponent, metricIndex, -1)"
                            @click="moveAnalysisMetricItem(selectedComponent, metricIndex, -1)"
                          >
                            上移
                          </el-button>
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveAnalysisMetricItem(selectedComponent, metricIndex, 1)"
                            @click="moveAnalysisMetricItem(selectedComponent, metricIndex, 1)"
                          >
                            下移
                          </el-button>
                          <el-button link type="danger" @click="removeAnalysisMetricItem(selectedComponent, metricIndex)">删除</el-button>
                        </div>
                      </div>
                      <el-form-item label="字段">
                        <el-select v-model="metric.fieldName" filterable clearable placeholder="选择指标字段" @change="syncAnalysisTableConfig(selectedComponent)">
                          <el-option v-for="field in selectedMetricFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                        </el-select>
                      </el-form-item>
                      <el-form-item label="列名">
                        <el-input v-model="metric.label" placeholder="显示用列名" clearable @input="syncAnalysisTableConfig(selectedComponent)" />
                      </el-form-item>
                      <el-form-item label="汇总函数">
                        <el-select v-model="metric.aggregate" placeholder="汇总函数" @change="syncAnalysisTableConfig(selectedComponent)">
                          <el-option label="求和 SUM" value="SUM" />
                          <el-option label="计数 COUNT" value="COUNT" />
                          <el-option label="平均 AVG" value="AVG" />
                          <el-option label="最大 MAX" value="MAX" />
                          <el-option label="最小 MIN" value="MIN" />
                        </el-select>
                      </el-form-item>
                    </div>
                  </div>
                </div>
                <div class="table-prop-group">
                  <div class="table-prop-group-title">
                    <span>排序规则</span>
                    <el-button link type="primary" @click="addAnalysisSortItem(selectedComponent)">添加排序</el-button>
                  </div>
                  <div class="metric-item-panel">
                    <div v-for="(sort, sortIndex) in selectedComponent.defaultSorts || []" :key="sort.uid || sortIndex" class="metric-item-row analysis-sort-row">
                      <div class="metric-item-head">
                        <span class="metric-item-index">{{ sortIndex + 1 }}</span>
                        <strong>{{ analysisSortLabel(selectedComponent, sort.sortCode) || '未选择排序字段' }}</strong>
                        <div class="metric-item-actions dimension-field-actions">
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveAnalysisSortItem(selectedComponent, sortIndex, -1)"
                            @click="moveAnalysisSortItem(selectedComponent, sortIndex, -1)"
                          >
                            上移
                          </el-button>
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveAnalysisSortItem(selectedComponent, sortIndex, 1)"
                            @click="moveAnalysisSortItem(selectedComponent, sortIndex, 1)"
                          >
                            下移
                          </el-button>
                          <el-button link type="danger" @click="removeAnalysisSortItem(selectedComponent, sortIndex)">删除</el-button>
                        </div>
                      </div>
                      <el-form-item label="字段">
                        <el-select v-model="sort.sortCode" clearable placeholder="选择排序字段" @change="syncAnalysisTableConfig(selectedComponent)">
                          <el-option
                            v-for="option in analysisSortFieldOptions(selectedComponent)"
                            :key="option.sortCode"
                            :label="option.label"
                            :value="option.sortCode"
                            :disabled="isAnalysisSortFieldUsed(selectedComponent, option.sortCode, sortIndex)"
                          />
                        </el-select>
                      </el-form-item>
                      <el-form-item label="方向">
                        <el-select v-model="sort.sortOrder" @change="syncAnalysisTableConfig(selectedComponent)">
                          <el-option label="升序" value="ASC" />
                          <el-option label="降序" value="DESC" />
                        </el-select>
                      </el-form-item>
                    </div>
                    <div v-if="!(selectedComponent.defaultSorts || []).length" class="hint">未设置默认排序</div>
                  </div>
                </div>
                <el-form-item label="分页条数">
                  <el-input-number v-model="selectedComponent.pageSize" :min="5" :max="200" :step="5" />
                </el-form-item>
                <el-form-item label="画布宽度">
                  <el-input-number v-model="selectedComponent.w" :min="3" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
                <el-form-item label="高度(px)">
                  <el-input-number
                    v-model="selectedComponent.heightPx"
                    :min="componentMinHeightPx(selectedComponent)"
                    :max="1600"
                    :step="8"
                    @change="onComponentSizeChange(selectedComponent)"
                  />
                </el-form-item>
              </template>
              <template v-else-if="selectedComponent.type === 'QUERY_FILTERS'">
                <el-form-item label="标题">
                  <el-input v-model="selectedComponent.title" />
                </el-form-item>
                <el-form-item label="画布宽度">
                  <el-input-number v-model="selectedComponent.w" :min="2" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
                <el-form-item label="高度(px)">
                  <el-input-number v-model="selectedComponent.heightPx" :min="componentMinHeightPx(selectedComponent)" :max="1600" :step="8" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
              </template>
              <template v-else-if="isQueryControlComponent(selectedComponent)">
                <el-form-item label="控件类型">
                  <el-select :model-value="queryControlFilter(selectedComponent)?.componentType || 'INPUT'" @change="value => setQueryControlComponentType(selectedComponent, value)">
                    <el-option label="输入框" value="INPUT" />
                    <el-option label="下拉框" value="SELECT" />
                    <el-option label="树形选择" value="TREE_SELECT" />
                    <el-option label="日期" value="DATE" />
                    <el-option label="日期范围" value="DATE_RANGE" />
                    <el-option label="维度选择" value="DIMENSION_SELECTOR" />
                  </el-select>
                </el-form-item>
                <el-form-item v-if="queryControlFilter(selectedComponent)?.componentType === 'DIMENSION_SELECTOR'" label="展示样式">
                  <el-select
                    :model-value="dimensionSelectorDisplayStyle(queryControlFilter(selectedComponent))"
                    @change="value => setDimensionSelectorDisplayStyle(queryControlFilter(selectedComponent), value)"
                  >
                    <el-option label="按钮" value="BUTTON" />
                    <el-option label="Checkbox" value="CHECKBOX" />
                    <el-option label="下拉列表" value="SELECT" />
                  </el-select>
                </el-form-item>
                <div v-if="queryControlFilter(selectedComponent)?.componentType === 'DIMENSION_SELECTOR'" class="table-prop-group">
                  <div class="table-prop-group-title">
                    <span>维度字段</span>
                    <el-button link type="primary" @click="addDimensionSelectorFilterField(queryControlFilter(selectedComponent))">添加维度</el-button>
                  </div>
                  <div class="metric-item-panel">
                    <div v-for="(fieldName, fieldIndex) in queryControlFilter(selectedComponent)?.dimensionFields || []" :key="fieldName" class="metric-item-row dimension-field-row">
                      <div class="metric-item-head">
                        <span class="metric-item-index">{{ fieldIndex + 1 }}</span>
                        <strong>{{ dimensionSelectorAlias(queryControlFilter(selectedComponent), fieldName) || resolveFieldLabel(fieldName) || '未选择字段' }}</strong>
                        <div class="metric-item-actions dimension-field-actions">
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveDimensionSelectorFilterField(queryControlFilter(selectedComponent), fieldIndex, -1)"
                            @click="moveDimensionSelectorFilterField(queryControlFilter(selectedComponent), fieldIndex, -1)"
                          >
                            上移
                          </el-button>
                          <el-button
                            link
                            type="primary"
                            :disabled="!canMoveDimensionSelectorFilterField(queryControlFilter(selectedComponent), fieldIndex, 1)"
                            @click="moveDimensionSelectorFilterField(queryControlFilter(selectedComponent), fieldIndex, 1)"
                          >
                            下移
                          </el-button>
                          <el-button link type="danger" @click="removeDimensionSelectorFilterField(queryControlFilter(selectedComponent), fieldName)">删除</el-button>
                        </div>
                      </div>
                      <el-form-item label="字段">
                        <el-select
                          :model-value="fieldName"
                          filterable
                          clearable
                          placeholder="选择维度字段"
                          @change="value => setDimensionSelectorFilterField(queryControlFilter(selectedComponent), fieldName, value)"
                        >
                          <el-option v-for="field in dimensionFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                        </el-select>
                      </el-form-item>
                      <el-form-item label="中文列名">
                        <el-input
                          :model-value="dimensionSelectorAlias(queryControlFilter(selectedComponent), fieldName)"
                          placeholder="显示用列名"
                          clearable
                          @input="setDimensionSelectorAlias(queryControlFilter(selectedComponent), fieldName, $event)"
                        />
                      </el-form-item>
                      <el-form-item label="格式">
                        <el-select
                          :model-value="dimensionSelectorFormat(queryControlFilter(selectedComponent), fieldName)"
                          placeholder="维度格式"
                          @change="setDimensionSelectorFormat(queryControlFilter(selectedComponent), fieldName, $event)"
                        >
                          <el-option v-for="option in dimensionFormatOptions" :key="option.value" :label="option.label" :value="option.value" />
                        </el-select>
                      </el-form-item>
                      <el-form-item label="默认选择">
                        <el-switch
                          :model-value="isDimensionSelectorFieldDefaultSelected(queryControlFilter(selectedComponent), fieldName)"
                          :active-value="true"
                          :inactive-value="false"
                          @change="value => setDimensionSelectorFieldDefaultSelected(queryControlFilter(selectedComponent), fieldName, value)"
                        />
                      </el-form-item>
                    </div>
                  </div>
                </div>
                <el-form-item v-if="isOptionFilter(queryControlFilter(selectedComponent))" label="是否多选">
                  <el-switch
                    :model-value="isMultipleFilter(queryControlFilter(selectedComponent))"
                    :active-value="true"
                    :inactive-value="false"
                    @change="value => setQueryControlMultiple(selectedComponent, value)"
                  />
                </el-form-item>
                <template v-if="queryControlFilter(selectedComponent)?.componentType === 'SELECT' && queryControlFilter(selectedComponent)?.optionSource === 'DIM'">
                  <el-form-item label="开启级联">
                    <el-switch
                      :model-value="queryControlFilter(selectedComponent)?.cascadeEnabled === true"
                      :active-value="true"
                      :inactive-value="false"
                      :disabled="!filterCascadeAvailable(queryControlFilter(selectedComponent))"
                      @change="value => setQueryControlCascade(selectedComponent, value)"
                    />
                    <div v-if="queryControlFilter(selectedComponent)?.dimId && !filterCascadeAvailable(queryControlFilter(selectedComponent))" class="form-tip">
                      当前码表未配置父级关联字段，不能开启级联。
                    </div>
                  </el-form-item>
                  <template v-if="queryControlFilter(selectedComponent)?.cascadeEnabled && filterCascadeAvailable(queryControlFilter(selectedComponent))">
                    <el-form-item label="上级下拉">
                      <el-select
                        :model-value="queryControlFilter(selectedComponent)?.parentFilterCode"
                        clearable
                        filterable
                        placeholder="选择上级下拉"
                        @change="value => setQueryControlCascadeParent(selectedComponent, value)"
                      >
                        <el-option
                          v-for="filter in cascadeParentFilterCandidates(queryControlFilter(selectedComponent))"
                          :key="filter.filterCode || filter.fieldName"
                          :label="filter.filterLabel || resolveFieldLabel(filter.fieldName)"
                          :value="filter.filterCode || filter.fieldName"
                        />
                      </el-select>
                    </el-form-item>
                    <el-form-item label="级联字段">
                      <el-select
                        :model-value="queryControlFilter(selectedComponent)?.cascadeField"
                        placeholder="选择级联字段"
                        @change="value => setQueryControlCascadeField(selectedComponent, value)"
                      >
                        <el-option
                          v-for="field in cascadeFieldOptions(queryControlFilter(selectedComponent))"
                          :key="field.value"
                          :label="field.label"
                          :value="field.value"
                        />
                      </el-select>
                    </el-form-item>
                  </template>
                </template>
                <el-form-item label="绑定字段">
                  <el-select :model-value="queryControlFilter(selectedComponent)?.fieldName" filterable clearable placeholder="选择字段" @change="value => setQueryControlField(selectedComponent, value)">
                    <el-option v-for="field in filterFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                  </el-select>
                </el-form-item>
                <el-form-item label="条件名称">
                  <el-input :model-value="queryControlFilter(selectedComponent)?.filterLabel" @input="value => setQueryControlLabel(selectedComponent, value)" />
                </el-form-item>
                <template v-if="isDateFilter(queryControlFilter(selectedComponent))">
                  <el-form-item v-if="queryControlFilter(selectedComponent)?.componentType === 'DATE'" label="默认日期">
                    <el-select :model-value="queryControlFilter(selectedComponent)?.defaultValue" clearable placeholder="无默认值" @change="value => setQueryControlDefaultValue(selectedComponent, value)">
                      <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                    </el-select>
                  </el-form-item>
                  <template v-else>
                    <el-form-item label="默认开始">
                      <el-select
                        :model-value="dateRangeDefaultPart(queryControlFilter(selectedComponent), 'start')"
                        clearable
                        placeholder="无默认值"
                        @change="value => setQueryControlDateRangeDefaultPart(selectedComponent, 'start', value)"
                      >
                        <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                      </el-select>
                    </el-form-item>
                    <el-form-item label="默认结束">
                      <el-select
                        :model-value="dateRangeDefaultPart(queryControlFilter(selectedComponent), 'end')"
                        clearable
                        placeholder="无默认值"
                        @change="value => setQueryControlDateRangeDefaultPart(selectedComponent, 'end', value)"
                      >
                        <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                      </el-select>
                    </el-form-item>
                  </template>
                </template>
                <el-form-item label="画布宽度">
                  <el-input-number v-model="selectedComponent.w" :min="queryControlMinWidth(selectedComponent)" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
                <el-form-item v-if="!isQueryControlInQueryFormPanel(selectedComponent)" label="高度(px)">
                  <el-input-number v-model="selectedComponent.heightPx" :min="componentMinHeightPx(selectedComponent)" :max="320" :step="8" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
              </template>
              <template v-else-if="selectedComponent.type === 'PANEL'">
                <el-form-item label="标题">
                  <el-input v-model="selectedComponent.title" />
                </el-form-item>
                <el-form-item label="显示标题">
                  <el-switch v-model="selectedComponent.showHeader" />
                </el-form-item>
                <el-form-item label="图标">
                  <el-select v-model="selectedComponent.iconName" filterable clearable placeholder="选择图标">
                    <el-option v-for="icon in metricIconOptions" :key="icon.key" :label="icon.label" :value="icon.name" />
                  </el-select>
                </el-form-item>
                <el-form-item label="面板样式">
                  <el-select v-model="selectedComponent.panelStyle">
                    <el-option label="普通" value="plain" />
                    <el-option label="强调" value="emphasis" />
                    <el-option label="分隔" value="divider" />
                  </el-select>
                </el-form-item>
                <el-form-item label="面板用途">
                  <el-select v-model="selectedComponent.panelPurpose" @change="onPanelPurposeChange(selectedComponent)">
                    <el-option label="普通面板" value="NORMAL" />
                    <el-option label="查询表单" value="QUERY_FORM" />
                  </el-select>
                </el-form-item>
                <el-form-item label="内边距">
                  <el-input-number v-model="selectedComponent.padding" :min="0" :max="48" :step="4" />
                </el-form-item>
                <template v-if="!isQueryFormPanel(selectedComponent)">
                  <el-form-item label="吸附行高">
                    <el-input-number
                      v-model="selectedComponent.gridRowHeight"
                      :min="22"
                      :max="80"
                      :step="4"
                      @change="onPanelGridMetricChange(selectedComponent)"
                    />
                  </el-form-item>
                  <el-form-item label="行间距">
                    <el-input-number
                      v-model="selectedComponent.gridRowGap"
                      :min="0"
                      :max="32"
                      :step="2"
                      @change="onPanelGridMetricChange(selectedComponent)"
                    />
                  </el-form-item>
                  <el-form-item label="列间距">
                    <el-input-number
                      v-model="selectedComponent.gridColumnGap"
                      :min="0"
                      :max="32"
                      :step="2"
                      @change="onPanelGridMetricChange(selectedComponent)"
                    />
                  </el-form-item>
                </template>
                <el-form-item label="高度模式">
                  <el-segmented
                    v-model="selectedComponent.heightMode"
                    :options="[
                      { label: '动态高度', value: 'AUTO' },
                      { label: '固定高度', value: 'FIXED' }
                    ]"
                  />
                </el-form-item>
                <el-form-item label="画布宽度">
                  <el-input-number v-model="selectedComponent.w" :min="2" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
                <el-form-item :label="selectedComponent.heightMode === 'FIXED' ? '固定高度(px)' : '动态高度(px)'">
                  <el-input-number
                    v-model="selectedComponent.heightPx"
                    :disabled="selectedComponent.heightMode !== 'FIXED'"
                    :min="componentMinHeightPx(selectedComponent)"
                    :max="4000"
                    :step="8"
                    @change="onComponentSizeChange(selectedComponent)"
                  />
                  <span v-if="selectedComponent.heightMode !== 'FIXED'" class="inline-count-tip">
                    {{ panelAutoHeightPx(selectedComponent) }} px
                  </span>
                </el-form-item>
              </template>
              <template v-else-if="selectedComponent.type === 'BUTTON'">
                <el-form-item label="按钮文本">
                  <el-input v-model="selectedComponent.text" @input="syncButtonTitle(selectedComponent)" />
                </el-form-item>
                <el-form-item label="图标">
                  <el-popover
                    placement="bottom-start"
                    trigger="click"
                    width="360"
                    popper-class="metric-icon-popover"
                  >
                    <template #reference>
                      <button type="button" class="metric-icon-current">
                        <el-icon><component :is="componentIcon(selectedComponent)" /></el-icon>
                        <span>{{ buttonIconLabel(selectedComponent) }}</span>
                      </button>
                    </template>
                    <div class="metric-icon-library">
                      <el-input v-model="metricIconKeyword" size="small" clearable placeholder="搜索图标" />
                      <div class="metric-icon-grid">
                        <button
                          v-for="icon in filteredMetricIconOptions"
                          :key="icon.key"
                          type="button"
                          class="metric-icon-option"
                          :class="{ active: isButtonIconSelected(selectedComponent, icon) }"
                          :title="icon.label"
                          @click="selectComponentIcon(selectedComponent, icon.name)"
                        >
                          <el-icon><component :is="icon.component" /></el-icon>
                          <span>{{ icon.label }}</span>
                        </button>
                      </div>
                    </div>
                  </el-popover>
                </el-form-item>
                <el-form-item label="按钮类型">
                  <el-select v-model="selectedComponent.buttonType">
                    <el-option label="主要" value="primary" />
                    <el-option label="默认" value="default" />
                    <el-option label="成功" value="success" />
                    <el-option label="警告" value="warning" />
                    <el-option label="危险" value="danger" />
                  </el-select>
                </el-form-item>
                <el-form-item label="按钮尺寸">
                  <el-select v-model="selectedComponent.buttonSize">
                    <el-option label="默认" value="default" />
                    <el-option label="小" value="small" />
                    <el-option label="大" value="large" />
                  </el-select>
                </el-form-item>
                <el-form-item label="对齐方式">
                  <el-select v-model="selectedComponent.align">
                    <el-option v-for="option in alignOptions" :key="option.value" :label="option.label" :value="option.value" />
                  </el-select>
                </el-form-item>
                <el-form-item label="点击动作">
                  <el-select v-model="selectedComponent.actionCode">
                    <el-option label="查询" value="QUERY" />
                    <el-option label="重置" value="RESET" />
                  </el-select>
                </el-form-item>
                <el-form-item label="画布宽度">
                  <el-input-number v-model="selectedComponent.w" :min="1" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
                <el-form-item label="高度(px)">
                  <el-input-number v-model="selectedComponent.heightPx" :min="componentMinHeightPx(selectedComponent)" :max="240" :step="8" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
              </template>
              <template v-else>
                <el-form-item label="标题">
                  <el-input v-model="selectedComponent.title" />
                </el-form-item>
                <el-form-item v-if="selectedComponent.type === 'TEXT'" label="文本">
                  <el-input v-model="selectedComponent.text" type="textarea" :rows="3" />
                </el-form-item>
                <template v-if="selectedComponent.type === 'METRIC_CARD'">
                  <el-form-item label="指标字段">
                    <el-select v-model="selectedComponent.fieldName" filterable clearable placeholder="选择指标字段" @change="syncMetricCardConfig(selectedComponent)">
                      <el-option v-for="field in selectedMetricFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                    </el-select>
                  </el-form-item>
                  <el-form-item label="展示标签">
                    <el-input v-model="selectedComponent.label" placeholder="例如：订单金额" clearable @input="syncMetricCardConfig(selectedComponent)" />
                  </el-form-item>
                  <el-form-item label="聚合函数">
                    <el-select v-model="selectedComponent.aggregate" placeholder="聚合函数" @change="syncMetricCardConfig(selectedComponent)">
                      <el-option label="求和 SUM" value="SUM" />
                      <el-option label="计数 COUNT" value="COUNT" />
                      <el-option label="平均 AVG" value="AVG" />
                      <el-option label="最大 MAX" value="MAX" />
                      <el-option label="最小 MIN" value="MIN" />
                    </el-select>
                  </el-form-item>
                  <el-form-item label="图标">
                    <el-popover
                      placement="bottom-start"
                      trigger="click"
                      width="360"
                      popper-class="metric-icon-popover"
                    >
                      <template #reference>
                        <button type="button" class="metric-icon-current">
                          <el-icon><component :is="componentIcon(selectedComponent)" /></el-icon>
                          <span>{{ metricCardIconLabel(selectedComponent) }}</span>
                        </button>
                      </template>
                      <div class="metric-icon-library">
                        <el-input
                          v-model="metricIconKeyword"
                          size="small"
                          clearable
                          placeholder="搜索图标"
                        />
                        <div class="metric-icon-grid">
                          <button
                            v-for="icon in filteredMetricIconOptions"
                            :key="icon.key"
                            type="button"
                            class="metric-icon-option"
                            :class="{ active: isMetricCardIconSelected(selectedComponent, icon) }"
                            :title="icon.label"
                            @click="selectMetricCardIcon(selectedComponent, icon.name)"
                          >
                            <el-icon><component :is="icon.component" /></el-icon>
                            <span>{{ icon.label }}</span>
                          </button>
                        </div>
                      </div>
                    </el-popover>
                  </el-form-item>
                </template>
                <el-form-item v-if="selectedComponent.type !== 'TEXT' && selectedComponent.type !== 'METRIC_CARD' && !isChart(selectedComponent)" label="指标字段">
                  <el-select v-model="selectedComponent.fieldName" filterable clearable>
                    <el-option v-for="field in selectedMetricFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                  </el-select>
                </el-form-item>
                <template v-if="isChart(selectedComponent)">
                  <div class="table-prop-group chart-prop-group">
                    <div class="table-prop-group-title">
                      <span>图表指标配置</span>
                      <el-button v-if="selectedComponent.type !== 'PIE_CHART'" link type="primary" @click="addChartMetricItem(selectedComponent)">添加指标</el-button>
                    </div>
                    <div v-if="selectedComponent.type === 'PIE_CHART'" class="chart-config-tip">饼图需要一个指标字段，用来计算每个扇区的大小。</div>
                    <div class="metric-item-panel">
                      <div v-for="(metric, metricIndex) in selectedComponent.metrics || []" :key="metric.uid" class="metric-item-row">
                        <div class="metric-item-head">
                          <span class="metric-item-index">{{ metricIndex + 1 }}</span>
                          <strong>{{ metric.label || resolveFieldLabel(metric.fieldName) || '未选择指标' }}</strong>
                          <el-button v-if="selectedComponent.type !== 'PIE_CHART' || (selectedComponent.metrics || []).length > 1" link type="danger" @click="removeChartMetricItem(selectedComponent, metricIndex)">删除</el-button>
                        </div>
                        <el-form-item label="字段">
                          <el-select v-model="metric.fieldName" filterable clearable placeholder="选择指标字段" @change="syncChartMetricConfig(selectedComponent)">
                            <el-option v-for="field in selectedMetricFields" :key="field.fieldName" :label="fieldLabel(field)" :value="field.fieldName" />
                          </el-select>
                        </el-form-item>
                        <el-form-item label="别名">
                          <el-input v-model="metric.label" placeholder="展示别名" clearable @input="syncChartMetricConfig(selectedComponent)" />
                        </el-form-item>
                        <el-form-item label="聚合">
                          <el-select v-model="metric.aggregate" placeholder="聚合函数" @change="syncChartMetricConfig(selectedComponent)">
                            <el-option label="求和 SUM" value="SUM" />
                            <el-option label="计数 COUNT" value="COUNT" />
                            <el-option label="平均 AVG" value="AVG" />
                            <el-option label="最大 MAX" value="MAX" />
                            <el-option label="最小 MIN" value="MIN" />
                          </el-select>
                        </el-form-item>
                      </div>
                    </div>
                  </div>
                </template>
                <el-form-item v-if="selectedComponent.type !== 'TEXT' && selectedComponent.type !== 'METRIC_CARD' && !isChart(selectedComponent)" label="聚合">
                  <el-select v-model="selectedComponent.aggregate">
                    <el-option label="SUM" value="SUM" />
                    <el-option label="COUNT" value="COUNT" />
                    <el-option label="AVG" value="AVG" />
                    <el-option label="MAX" value="MAX" />
                    <el-option label="MIN" value="MIN" />
                  </el-select>
                </el-form-item>
                <el-form-item label="宽度">
                  <el-input-number v-model="selectedComponent.w" :min="2" :max="12" @change="onComponentSizeChange(selectedComponent)" />
                </el-form-item>
                <el-form-item label="高度(px)">
                  <el-input-number
                    v-model="selectedComponent.heightPx"
                    :min="componentMinHeightPx(selectedComponent)"
                    :max="1600"
                    :step="8"
                    @change="onComponentSizeChange(selectedComponent)"
                  />
                </el-form-item>
              </template>
            </template>
          </el-form>
        </template>
        <div v-else class="empty-props">选择画布组件后配置属性</div>
      </aside>
    </div>

    <el-dialog v-model="previewVisible" width="86%" class="report-preview-dialog" @opened="renderPreviewCharts">
      <template #header>
        <div class="preview-dialog-hero">
          <div class="preview-dialog-brand">
            <div class="preview-dialog-icon">
              <el-icon><DataAnalysis /></el-icon>
            </div>
            <div>
              <h2>报表预览</h2>
              <p>拖拽配置生成的通用报表页面，支持查询、统计、分析与导出</p>
            </div>
          </div>
          <div class="preview-dialog-actions">
            <el-button :loading="previewing" @click="runPreviewWithParams">
              <el-icon><Search /></el-icon>
              <span>刷新</span>
            </el-button>
          </div>
        </div>
      </template>
      <div v-if="showPreviewFixedQueryPanel" class="preview-query-panel" :style="filterSectionStyle()">
        <div class="preview-query-panel__title">
          <el-icon><Search /></el-icon>
          <span>查询条件</span>
        </div>
        <el-form v-if="filters.length" label-position="top" class="preview-query-form">
          <div class="preview-param-grid">
            <el-form-item
              v-for="filter in filters"
              :key="filter.filterCode || filter.uid"
              :label="`${filter.filterLabel || resolveFieldLabel(filter.fieldName)}${filter.requiredFlag === 1 ? ' *' : ''}`"
              :style="filterCanvasStyle(filter)"
            >
              <el-checkbox-group
                v-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'BUTTON'"
                v-model="previewParams[filter.filterCode || filter.fieldName]"
                @change="onPreviewParamChange(filter)"
              >
                <el-checkbox-button
                  v-for="dimension in previewDimensionSelectorItems(filter)"
                  :key="dimension.dimensionCode"
                  :value="dimension.dimensionCode"
                >
                  {{ dimension.dimensionLabel }}
                </el-checkbox-button>
              </el-checkbox-group>
              <el-checkbox-group
                v-else-if="filter.componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(filter) === 'CHECKBOX'"
                v-model="previewParams[filter.filterCode || filter.fieldName]"
                @change="onPreviewParamChange(filter)"
              >
                <el-checkbox
                  v-for="dimension in previewDimensionSelectorItems(filter)"
                  :key="dimension.dimensionCode"
                  :value="dimension.dimensionCode"
                >
                  {{ dimension.dimensionLabel }}
                </el-checkbox>
              </el-checkbox-group>
              <el-select
                v-else-if="filter.componentType === 'DIMENSION_SELECTOR'"
                v-model="previewParams[filter.filterCode || filter.fieldName]"
                multiple
                filterable
                clearable
                :placeholder="filter.filterLabel || '选择分析维度'"
                @change="onPreviewParamChange(filter)"
              >
                <el-option
                  v-for="dimension in previewDimensionSelectorItems(filter)"
                  :key="dimension.dimensionCode"
                  :label="dimension.dimensionLabel"
                  :value="dimension.dimensionCode"
                />
              </el-select>
              <el-date-picker
                v-else-if="filter.componentType === 'DATE'"
                v-model="previewParams[filter.filterCode || filter.fieldName]"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder="选择日期"
                @change="onPreviewParamChange(filter)"
              />
              <el-date-picker
                v-else-if="filter.componentType === 'DATE_RANGE'"
                v-model="previewParams[filter.filterCode || filter.fieldName]"
                class="query-date-range-picker"
                type="daterange"
                value-format="YYYY-MM-DD"
                range-separator="至"
                start-placeholder="开始日期"
                end-placeholder="结束日期"
                @change="onPreviewParamChange(filter)"
              />
              <el-select
                v-else-if="filter.componentType === 'SELECT'"
                v-model="previewParams[filter.filterCode || filter.fieldName]"
                :multiple="isMultipleFilter(filter)"
                filterable
                clearable
                :placeholder="filter.filterLabel"
                @change="onPreviewParamChange(filter)"
              >
                <el-option v-for="option in filterOptions(filter)" :key="option.value" :label="option.label" :value="option.value" />
              </el-select>
              <el-tree-select
                v-else-if="filter.componentType === 'TREE_SELECT'"
                v-model="previewParams[filter.filterCode || filter.fieldName]"
                :data="filterTreeOptions(filter)"
                :props="treeSelectProps"
                :multiple="isMultipleFilter(filter)"
                filterable
                clearable
                check-strictly
                node-key="value"
                :render-after-expand="false"
                :placeholder="filter.filterLabel"
                @change="onPreviewParamChange(filter)"
              />
              <el-input v-else v-model="previewParams[filter.filterCode || filter.fieldName]" :placeholder="filter.filterLabel" clearable @change="onPreviewParamChange(filter)" />
            </el-form-item>
          </div>
        </el-form>
        <div v-else class="preview-query-empty">当前报表未配置查询条件</div>
      </div>
      <div v-if="previewComponents.length" class="preview-grid" :style="{ ...resultSectionStyle(), ...previewGridStyle() }">
        <div
          v-for="component in previewComponents"
          :key="component.id"
          class="preview-widget"
          :class="`preview-widget-${component.type}`"
          :style="previewComponentStyle(component)"
        >
            <div v-if="component.type !== 'BUTTON' && !isQueryControlComponent(component) && (component.type !== 'PANEL' || component.showHeader !== false)" class="component-head">
              <span>{{ component.title }}</span>
              <div v-if="isPreviewConfigurableTable(component)" class="table-head-actions">
              <el-button link type="primary" @click="exportPreviewComponentTable(component)">
                <el-icon><Download /></el-icon>
                <span>导出数据</span>
              </el-button>
              <el-button link type="primary" @click="openPreviewColumnSettings(component)">
                <el-icon><Setting /></el-icon>
                <span>列设置</span>
              </el-button>
            </div>
          </div>
          <div class="component-body">
            <div v-if="component.type === 'TEXT'" class="text-preview">{{ component.text || component.title }}</div>
            <div v-else-if="isQueryControlComponent(component)" class="query-control-preview query-control-preview--real">
              <template v-if="queryControlFilter(component)">
                <div class="query-control-preview-label">
                  <span>{{ queryControlFilter(component).filterLabel }}</span>
                  <em v-if="queryControlFilter(component).requiredFlag === 1">*</em>
                </div>
                <el-checkbox-group
                  v-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(component)) === 'BUTTON'"
                  v-model="previewParams[queryControlParamKey(component)]"
                  @change="onPreviewParamChange(queryControlFilter(component))"
                >
                  <el-checkbox-button
                    v-for="dimension in previewDimensionSelectorItems(queryControlFilter(component))"
                    :key="dimension.dimensionCode"
                    :value="dimension.dimensionCode"
                  >
                    {{ dimension.dimensionLabel }}
                  </el-checkbox-button>
                </el-checkbox-group>
                <el-checkbox-group
                  v-else-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(component)) === 'CHECKBOX'"
                  v-model="previewParams[queryControlParamKey(component)]"
                  @change="onPreviewParamChange(queryControlFilter(component))"
                >
                  <el-checkbox
                    v-for="dimension in previewDimensionSelectorItems(queryControlFilter(component))"
                    :key="dimension.dimensionCode"
                    :value="dimension.dimensionCode"
                  >
                    {{ dimension.dimensionLabel }}
                  </el-checkbox>
                </el-checkbox-group>
                <el-select
                  v-else-if="queryControlFilter(component).componentType === 'DIMENSION_SELECTOR'"
                  v-model="previewParams[queryControlParamKey(component)]"
                  multiple
                  filterable
                  clearable
                  :placeholder="queryControlFilter(component).filterLabel || '选择分析维度'"
                  @change="onPreviewParamChange(queryControlFilter(component))"
                >
                  <el-option
                    v-for="dimension in previewDimensionSelectorItems(queryControlFilter(component))"
                    :key="dimension.dimensionCode"
                    :label="dimension.dimensionLabel"
                    :value="dimension.dimensionCode"
                  />
                </el-select>
                <el-date-picker
                  v-else-if="queryControlFilter(component).componentType === 'DATE'"
                  v-model="previewParams[queryControlParamKey(component)]"
                  type="date"
                  value-format="YYYY-MM-DD"
                  placeholder="选择日期"
                  @change="onPreviewParamChange(queryControlFilter(component))"
                />
                <el-date-picker
                  v-else-if="queryControlFilter(component).componentType === 'DATE_RANGE'"
                  v-model="previewParams[queryControlParamKey(component)]"
                  class="query-date-range-picker"
                  type="daterange"
                  value-format="YYYY-MM-DD"
                  range-separator="至"
                  start-placeholder="开始日期"
                  end-placeholder="结束日期"
                  @change="onPreviewParamChange(queryControlFilter(component))"
                />
                <el-select
                  v-else-if="queryControlFilter(component).componentType === 'SELECT'"
                  v-model="previewParams[queryControlParamKey(component)]"
                  :multiple="isMultipleFilter(queryControlFilter(component))"
                  filterable
                  clearable
                  :placeholder="queryControlFilter(component).filterLabel"
                  @change="onPreviewParamChange(queryControlFilter(component))"
                >
                  <el-option v-for="option in filterOptions(queryControlFilter(component))" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
                <el-tree-select
                  v-else-if="queryControlFilter(component).componentType === 'TREE_SELECT'"
                  v-model="previewParams[queryControlParamKey(component)]"
                  :data="filterTreeOptions(queryControlFilter(component))"
                  :props="treeSelectProps"
                  :multiple="isMultipleFilter(queryControlFilter(component))"
                  filterable
                  clearable
                  check-strictly
                  node-key="value"
                  :render-after-expand="false"
                  :placeholder="queryControlFilter(component).filterLabel"
                  @change="onPreviewParamChange(queryControlFilter(component))"
                />
                <el-input
                  v-else
                  v-model="previewParams[queryControlParamKey(component)]"
                  :placeholder="queryControlFilter(component).filterLabel"
                  clearable
                  @change="onPreviewParamChange(queryControlFilter(component))"
                />
              </template>
              <div v-else class="hint">未绑定查询字段</div>
            </div>
            <div v-else-if="component.type === 'QUERY_FILTERS'" class="query-filters-preview">
              <div v-if="filters.length" class="query-filters-preview-grid">
                <div v-for="filter in filters" :key="filter.uid || filter.filterCode" class="query-filter-preview-item" :style="{ gridColumn: `span ${Math.max(3, Math.min(Number(filter.w) || 3, 12))}` }">
                  <span>{{ filter.filterLabel || resolveFieldLabel(filter.fieldName) || '查询条件' }}</span>
                  <small>{{ filterComponentName(filter.componentType) }}</small>
                </div>
              </div>
              <div v-else class="hint">当前报表未配置查询条件</div>
            </div>
            <div v-else-if="component.type === 'METRIC_CARD'" class="preview-metric-card">
              <div class="preview-metric-card-main">
                <div class="metric-card-icon">
                  <el-icon><component :is="metricCardIcon(component)" /></el-icon>
                </div>
                <div class="preview-metric-card-text">
                  <strong>{{ previewMetricValue(component) }}</strong>
                  <span>{{ metricCardPreviewText(component) }}</span>
                </div>
              </div>
            </div>
            <div
              v-else-if="component.type === 'PANEL'"
              class="panel-workspace preview-panel-workspace"
              :class="[
                `panel-workspace--${component.panelStyle || 'plain'}`,
                { 'panel-workspace--query-form': isQueryFormPanel(component) }
              ]"
              :style="panelWorkspaceStyle(component)"
            >
              <div v-if="!panelChildren(component).length" class="panel-workspace-empty">面板暂无组件</div>
              <div
                v-for="child in panelChildren(component)"
                :key="child.id"
                class="panel-child-component"
                :class="{
                  'panel-child-component--button': child.type === 'BUTTON',
                  'panel-child-component--query-control': isQueryControlComponent(child),
                  'panel-child-component--query-form-item': isQueryFormPanel(component) && isQueryControlComponent(child),
                  'panel-child-component--query-form-action': isQueryFormPanel(component) && child.type === 'BUTTON'
                }"
                :style="panelChildStyle(child, component)"
              >
                <div v-if="child.type !== 'BUTTON' && !isQueryControlComponent(child)" class="panel-child-head">
                  <el-icon><component :is="componentIcon(child)" /></el-icon>
                  <span>{{ child.title || componentName(child.type) }}</span>
                </div>
                <div class="panel-child-body">
                  <div v-if="child.type === 'TEXT'" class="text-preview">{{ child.text || child.title }}</div>
                  <div v-else-if="isQueryControlComponent(child)" class="query-control-preview query-control-preview--real">
                    <template v-if="queryControlFilter(child)">
                      <div class="query-control-preview-label">
                        <span>{{ queryControlFilter(child).filterLabel }}</span>
                        <em v-if="queryControlFilter(child).requiredFlag === 1">*</em>
                      </div>
                      <el-checkbox-group
                      v-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(child)) === 'BUTTON'"
                        v-model="previewParams[queryControlParamKey(child)]"
                        @change="onPreviewParamChange(queryControlFilter(child))"
                      >
                        <el-checkbox-button
                          v-for="dimension in previewDimensionSelectorItems(queryControlFilter(child))"
                          :key="dimension.dimensionCode"
                          :value="dimension.dimensionCode"
                        >
                          {{ dimension.dimensionLabel }}
                        </el-checkbox-button>
                      </el-checkbox-group>
                    <el-checkbox-group
                      v-else-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR' && dimensionSelectorDisplayStyle(queryControlFilter(child)) === 'CHECKBOX'"
                      v-model="previewParams[queryControlParamKey(child)]"
                      @change="onPreviewParamChange(queryControlFilter(child))"
                    >
                      <el-checkbox
                        v-for="dimension in previewDimensionSelectorItems(queryControlFilter(child))"
                        :key="dimension.dimensionCode"
                        :value="dimension.dimensionCode"
                      >
                        {{ dimension.dimensionLabel }}
                      </el-checkbox>
                    </el-checkbox-group>
                    <el-select
                      v-else-if="queryControlFilter(child).componentType === 'DIMENSION_SELECTOR'"
                      v-model="previewParams[queryControlParamKey(child)]"
                        multiple
                        filterable
                        clearable
                        :placeholder="queryControlFilter(child).filterLabel || '选择分析维度'"
                        @change="onPreviewParamChange(queryControlFilter(child))"
                      >
                        <el-option
                          v-for="dimension in previewDimensionSelectorItems(queryControlFilter(child))"
                          :key="dimension.dimensionCode"
                          :label="dimension.dimensionLabel"
                          :value="dimension.dimensionCode"
                        />
                      </el-select>
                      <el-date-picker
                        v-else-if="queryControlFilter(child).componentType === 'DATE'"
                        v-model="previewParams[queryControlParamKey(child)]"
                        type="date"
                        value-format="YYYY-MM-DD"
                        placeholder="选择日期"
                        @change="onPreviewParamChange(queryControlFilter(child))"
                      />
                      <el-date-picker
                        v-else-if="queryControlFilter(child).componentType === 'DATE_RANGE'"
                        v-model="previewParams[queryControlParamKey(child)]"
                        class="query-date-range-picker"
                        type="daterange"
                        value-format="YYYY-MM-DD"
                        range-separator="至"
                        start-placeholder="开始日期"
                        end-placeholder="结束日期"
                        @change="onPreviewParamChange(queryControlFilter(child))"
                      />
                      <el-select
                        v-else-if="queryControlFilter(child).componentType === 'SELECT'"
                        v-model="previewParams[queryControlParamKey(child)]"
                        :multiple="isMultipleFilter(queryControlFilter(child))"
                        filterable
                        clearable
                        :placeholder="queryControlFilter(child).filterLabel"
                        @change="onPreviewParamChange(queryControlFilter(child))"
                      >
                        <el-option v-for="option in filterOptions(queryControlFilter(child))" :key="option.value" :label="option.label" :value="option.value" />
                      </el-select>
                      <el-tree-select
                        v-else-if="queryControlFilter(child).componentType === 'TREE_SELECT'"
                        v-model="previewParams[queryControlParamKey(child)]"
                        :data="filterTreeOptions(queryControlFilter(child))"
                        :props="treeSelectProps"
                        :multiple="isMultipleFilter(queryControlFilter(child))"
                        filterable
                        clearable
                        check-strictly
                        node-key="value"
                        :render-after-expand="false"
                        :placeholder="queryControlFilter(child).filterLabel"
                        @change="onPreviewParamChange(queryControlFilter(child))"
                      />
                      <el-input
                        v-else
                        v-model="previewParams[queryControlParamKey(child)]"
                        :placeholder="queryControlFilter(child).filterLabel"
                        clearable
                        @change="onPreviewParamChange(queryControlFilter(child))"
                      />
                    </template>
                    <div v-else class="hint">未绑定查询字段</div>
                  </div>
                  <div v-else-if="child.type === 'QUERY_FILTERS'" class="query-filters-preview">
                    <div v-if="filters.length" class="query-filters-preview-grid">
                      <div v-for="filter in filters" :key="filter.uid || filter.filterCode" class="query-filter-preview-item" :style="{ gridColumn: `span ${Math.max(3, Math.min(Number(filter.w) || 3, 12))}` }">
                        <span>{{ filter.filterLabel || resolveFieldLabel(filter.fieldName) || '查询条件' }}</span>
                        <small>{{ filterComponentName(filter.componentType) }}</small>
                      </div>
                    </div>
                    <div v-else class="hint">当前报表未配置查询条件</div>
                  </div>
                  <div v-else-if="child.type === 'METRIC_CARD'" class="preview-metric-card">
                    <div class="preview-metric-card-main">
                      <div class="metric-card-icon">
                        <el-icon><component :is="metricCardIcon(child)" /></el-icon>
                      </div>
                      <div class="preview-metric-card-text">
                        <strong>{{ previewMetricValue(child) }}</strong>
                        <span>{{ metricCardPreviewText(child) }}</span>
                      </div>
                    </div>
                  </div>
                  <div v-else-if="child.type === 'BUTTON'" class="button-component-preview" :style="{ justifyContent: buttonAlign(child.align) }">
                    <el-button :type="child.buttonType || 'primary'" :size="child.buttonSize || 'default'" :loading="previewing && child.actionCode === 'QUERY'" @click="handlePreviewButtonAction(child)">
                      <el-icon v-if="child.iconName"><component :is="componentIcon(child)" /></el-icon>
                      <span>{{ child.text || child.title || '查询' }}</span>
                    </el-button>
                  </div>
                  <div v-else-if="child.type === 'TABLE'" class="preview-table-scroll">
                    <div class="table-view-actions">
                      <el-button link type="primary" @click="exportPreviewComponentTable(child)">
                        <el-icon><Download /></el-icon>
                        <span>导出数据</span>
                      </el-button>
                      <el-button link type="primary" @click="openPreviewColumnSettings(child)">
                        <el-icon><Setting /></el-icon>
                        <span>列设置</span>
                      </el-button>
                    </div>
                    <el-table :data="previewTableRows(child)" border size="small" :height="componentTableHeight(child, { preview: true })" class="wide-data-table" :fit="false">
                      <el-table-column v-for="column in previewVisibleTableColumns(child)" :key="column.fieldName" :prop="column.fieldName" :label="column.columnLabel || resolveFieldLabel(column.fieldName)" :width="column.width || 140" :align="column.align || 'left'" />
                    </el-table>
                    <el-pagination
                      class="preview-pagination"
                      background
                      layout="total, sizes, prev, pager, next, jumper"
                      :total="previewTableTotal(child)"
                      :current-page="previewTablePageNum(child)"
                      :page-size="previewTablePageSize(child)"
                      :page-sizes="[5, 10, 20, 50, 100, 200]"
                      @current-change="page => changePreviewPage(child, page)"
                      @size-change="size => changePreviewPageSize(child, size)"
                    />
                  </div>
                  <div v-else-if="child.type === 'ANALYSIS_TABLE'" class="preview-table-scroll">
                    <div class="table-view-actions">
                      <el-button link type="primary" @click="exportPreviewComponentTable(child)">
                        <el-icon><Download /></el-icon>
                        <span>导出数据</span>
                      </el-button>
                      <el-button link type="primary" @click="openPreviewColumnSettings(child)">
                        <el-icon><Setting /></el-icon>
                        <span>列设置</span>
                      </el-button>
                    </div>
                    <el-table
                      :data="previewAnalysisRows(child)"
                      border
                      :height="componentTableHeight(child, { preview: true })"
                      class="wide-data-table"
                      :fit="false"
                      empty-text="暂无分析数据"
                      @header-dragend="(newWidth, oldWidth, column) => onPreviewAnalysisColumnResize(child, column, newWidth)"
                    >
                      <el-table-column
                        v-for="field in previewVisibleAnalysisFields(child)"
                        :key="field.fieldName"
                        :prop="field.fieldName"
                        :label="field.fieldLabel || field.fieldName"
                        :width="previewAnalysisColumnWidth(child, field)"
                      >
                        <template #default="{ row }">
                          <el-button
                            v-if="canPreviewDrillAnalysisCell(child, field, row)"
                            type="primary"
                            link
                            class="analysis-drill-link"
                            @click="openPreviewAnalysisDrillDetail(child, row, field)"
                          >
                            {{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}
                          </el-button>
                          <span v-else>{{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}</span>
                        </template>
                      </el-table-column>
                    </el-table>
                    <el-pagination
                      class="preview-pagination"
                      background
                      layout="total, sizes, prev, pager, next, jumper"
                      :total="previewAnalysisTotal(child)"
                      :current-page="previewAnalysisPageNum(child)"
                      :page-size="previewAnalysisPageSize(child)"
                      :page-sizes="[5, 10, 20, 50, 100, 200]"
                      @current-change="page => changePreviewAnalysisPage(child, page)"
                      @size-change="size => changePreviewAnalysisPageSize(child, size)"
                    />
                  </div>
                  <div v-else-if="isChart(child)" class="preview-chart-wrap" :style="chartCanvasStyle(child)">
                    <div v-if="hasChartData(previewChartRows(child))" :ref="setPreviewChartRef(child.id)" class="preview-chart" :style="chartCanvasStyle(child)"></div>
                    <el-empty v-else description="暂无图表数据" />
                  </div>
                  <div v-else class="hint">{{ componentName(child.type) }}</div>
                </div>
              </div>
            </div>
            <div v-else-if="component.type === 'BUTTON'" class="button-component-preview" :style="{ justifyContent: buttonAlign(component.align) }">
              <el-button
                :type="component.buttonType || 'primary'"
                :size="component.buttonSize || 'default'"
                :loading="previewing && component.actionCode === 'QUERY'"
                @click="handlePreviewButtonAction(component)"
              >
                <el-icon v-if="component.iconName"><component :is="componentIcon(component)" /></el-icon>
                <span>{{ component.text || component.title || '查询' }}</span>
              </el-button>
            </div>
            <template v-else-if="component.type === 'TABLE'">
              <div class="preview-table-scroll preview-detail-table-scroll" :style="componentTableScrollStyle(component, { preview: true })">
                <el-table
                  :data="previewTableRows(component)"
                  border
                  :height="componentTableHeight(component, { preview: true })"
                  class="wide-data-table"
                  :fit="false"
                  @header-dragend="(newWidth, oldWidth, column) => onPreviewTableColumnResize(component, column, newWidth)"
                >
                  <el-table-column
                    v-for="column in previewVisibleTableColumns(component)"
                    :key="column.fieldName"
                    :prop="column.fieldName"
                    :label="column.columnLabel || resolveFieldLabel(column.fieldName)"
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
                class="preview-pagination"
                background
                layout="total, sizes, prev, pager, next, jumper"
                :total="previewTableTotal(component)"
                :current-page="previewTablePageNum(component)"
                :page-size="previewTablePageSize(component)"
                :page-sizes="[5, 10, 20, 50, 100, 200]"
                @current-change="page => changePreviewPage(component, page)"
                @size-change="size => changePreviewPageSize(component, size)"
              />
            </template>
            <div v-else-if="isChart(component)" class="preview-chart-wrap" :style="chartCanvasStyle(component)">
              <div v-if="hasChartData(previewChartRows(component))" :ref="setPreviewChartRef(component.id)" class="preview-chart" :style="chartCanvasStyle(component)"></div>
              <el-empty v-else description="暂无图表数据" />
            </div>
            <div v-else-if="component.type === 'ANALYSIS_TABLE'" class="preview-table-scroll preview-analysis-table-scroll">
              <el-table
                :data="previewAnalysisRows(component)"
                border
                :height="componentTableHeight(component, { preview: true })"
                class="wide-data-table"
                :fit="false"
                empty-text="暂无分析数据"
                @header-dragend="(newWidth, oldWidth, column) => onPreviewAnalysisColumnResize(component, column, newWidth)"
              >
                <el-table-column
                  v-for="field in previewVisibleAnalysisFields(component)"
                  :key="field.fieldName"
                  :prop="field.fieldName"
                  :label="field.fieldLabel || field.fieldName"
                  :width="previewAnalysisColumnWidth(component, field)"
                >
                  <template #default="{ row }">
                    <el-button
                      v-if="canPreviewDrillAnalysisCell(component, field, row)"
                      type="primary"
                      link
                      class="analysis-drill-link"
                      @click="openPreviewAnalysisDrillDetail(component, row, field)"
                    >
                      {{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}
                    </el-button>
                    <span v-else>{{ formatDisplayValue(row[field.fieldName], field.formatPattern) }}</span>
                  </template>
                </el-table-column>
              </el-table>
              <el-pagination
                class="preview-pagination"
                background
                layout="total, sizes, prev, pager, next, jumper"
                :total="previewAnalysisTotal(component)"
                :current-page="previewAnalysisPageNum(component)"
                :page-size="previewAnalysisPageSize(component)"
                :page-sizes="[5, 10, 20, 50, 100, 200]"
                @current-change="page => changePreviewAnalysisPage(component, page)"
                @size-change="size => changePreviewAnalysisPageSize(component, size)"
              />
            </div>
            <el-empty v-else description="暂无预览数据" />
          </div>
        </div>
      </div>
      <div v-else class="preview-table-scroll">
        <div class="table-view-actions">
          <el-button link type="primary" @click="exportPreviewFallback">
            <el-icon><Download /></el-icon>
            <span>导出数据</span>
          </el-button>
          <el-button link type="primary" @click="openPreviewFallbackColumnSettings">
            <el-icon><Setting /></el-icon>
            <span>列设置</span>
          </el-button>
        </div>
        <el-table
          :data="previewRows"
          border
          max-height="520"
          class="wide-data-table"
          :fit="false"
          @header-dragend="(newWidth, oldWidth, column) => onPreviewFallbackColumnResize(column, newWidth)"
        >
          <el-table-column v-for="field in previewVisibleFallbackFields()" :key="field.fieldName" :prop="field.fieldName" :label="field.fieldLabel || field.fieldName" :width="previewFallbackColumnWidth(field)" />
        </el-table>
      </div>
    </el-dialog>
    <el-dialog
      v-model="previewAnalysisDrill.visible"
      :title="previewAnalysisDrillTitle"
      width="82%"
      class="analysis-drill-dialog"
      destroy-on-close
    >
      <div class="analysis-drill-path">{{ previewAnalysisDrillPathText }}</div>
      <div class="table-view-actions">
        <el-button link type="primary" @click="exportPreviewAnalysisDrill">
          <el-icon><Download /></el-icon>
          <span>导出数据</span>
        </el-button>
        <el-button link type="primary" @click="openPreviewDrillColumnSettings">
          <el-icon><Setting /></el-icon>
          <span>列设置</span>
        </el-button>
      </div>
      <div class="preview-table-scroll analysis-drill-table-wrap">
        <el-table
          v-loading="previewAnalysisDrill.loading"
          :data="previewAnalysisDrill.rows"
          border
          max-height="520"
          class="wide-data-table"
          :fit="false"
          empty-text="暂无下钻明细"
          @header-dragend="(newWidth, oldWidth, column) => onPreviewAnalysisDrillColumnResize(column, newWidth)"
        >
          <el-table-column
            v-for="field in previewVisibleAnalysisDrillFields()"
            :key="field.fieldName"
            :prop="field.fieldName"
            :label="field.fieldLabel || field.fieldName"
            :width="previewAnalysisDrillColumnWidth(field)"
            :align="previewAnalysisDrillColumnAlign(field)"
          >
            <template #default="{ row }">
              <span>{{ formatDisplayValue(row[field.fieldName], previewAnalysisDrillFormatPattern(field, row[field.fieldName])) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <el-pagination
        class="preview-pagination"
        background
        layout="total, sizes, prev, pager, next, jumper"
        :total="previewAnalysisDrill.total"
        :current-page="previewAnalysisDrill.pageNum"
        :page-size="previewAnalysisDrill.pageSize"
        :page-sizes="[5, 10, 20, 50, 100, 200]"
        @current-change="changePreviewAnalysisDrillPage"
        @size-change="changePreviewAnalysisDrillPageSize"
      />
    </el-dialog>
    <el-dialog
      v-model="drillColumnDialog.visible"
      :title="drillColumnDialogTitle"
      width="920px"
      class="drill-column-dialog"
      destroy-on-close
    >
      <div class="drill-column-toolbar">
        <div>
          <strong>{{ drillColumnDialog.metricLabel || '下钻明细列' }}</strong>
          <span>{{ drillColumnDialog.datasetCode || '当前分析数据集' }}</span>
        </div>
        <div>
          <el-button :loading="drillColumnDialog.loading" @click="resetDrillColumnsFromDataset">重置为数据集字段</el-button>
          <el-button type="primary" @click="saveDrillColumnConfig">确定</el-button>
        </div>
      </div>
      <el-table
        v-loading="drillColumnDialog.loading"
        :data="drillColumnDialog.columns"
        border
        size="small"
        max-height="520"
        class="drill-column-config-table"
        empty-text="暂无可配置字段"
      >
        <el-table-column label="显示" width="72" align="center">
          <template #default="{ row }">
            <el-switch v-model="row.visibleFlag" :active-value="1" :inactive-value="0" />
          </template>
        </el-table-column>
        <el-table-column prop="fieldName" label="字段" min-width="160" />
        <el-table-column label="列名" min-width="170">
          <template #default="{ row }">
            <el-input v-model="row.columnLabel" placeholder="列名" />
          </template>
        </el-table-column>
        <el-table-column label="列宽" width="128">
          <template #default="{ row }">
            <el-input-number v-model="row.width" :min="80" :max="520" :step="10" controls-position="right" />
          </template>
        </el-table-column>
        <el-table-column label="对齐" width="150">
          <template #default="{ row }">
            <el-select v-model="row.align" placeholder="对齐">
              <el-option v-for="option in alignOptions" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="格式化" width="170">
          <template #default="{ row }">
            <el-select v-model="row.formatPattern" placeholder="原值">
              <el-option v-for="option in columnFormatOptions" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="敏感" width="82" align="center">
          <template #default="{ row }">
            <el-switch
              v-model="row.sensitiveFlag"
              :active-value="1"
              :inactive-value="0"
              @change="syncColumnMaskPattern(row)"
            />
          </template>
        </el-table-column>
        <el-table-column label="脱敏方式" width="150">
          <template #default="{ row }">
            <el-select v-model="row.maskPattern" :disabled="Number(row.sensitiveFlag) !== 1" placeholder="无">
              <el-option v-for="option in maskPatternOptions" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
          </template>
        </el-table-column>
      </el-table>
      <div class="drill-column-tip">下钻列配置只作用于当前指标，预览页和真实报表都会按这里的列宽、对齐、格式化和脱敏设置展示。</div>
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
import { BarChart, LineChart, PieChart as EchartsPieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { getReportDataset, getTemplateDesignSchema, listDimDefines, listDimOptions, listReportDatasets, previewAnalysisDrillDetailTemplateDesign, previewAnalysisTemplateDesign, previewTemplateDesign, publishTemplate, saveTemplateDesign } from '@/api/report'

echarts.use([BarChart, LineChart, EchartsPieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])

const ALL_OPTION_VALUE = '__REPORT_ALL__'
const ICON_LIBRARY_GROUPS = [
  {
    name: '导航',
    icons: [
      { name: 'home', label: '首页', component: 'House' },
      { name: 'dashboard', label: '仪表盘', component: 'Odometer' },
      { name: 'kanban', label: '看板', component: 'DataBoard' },
      { name: 'analysis', label: '分析', component: 'TrendCharts' },
      { name: 'report', label: '报表', component: 'Document' },
      { name: 'bigScreen', label: '数据大屏', component: 'Monitor' },
      { name: 'list', label: '列表', component: 'List' },
      { name: 'table', label: '表格', component: 'Grid' },
      { name: 'detail', label: '详情', component: 'Memo' },
      { name: 'morePage', label: '面包屑', component: 'DArrowRight' },
      { name: 'menu', label: '菜单', component: 'Menu' },
      { name: 'more', label: '更多', component: 'More' }
    ]
  },
  {
    name: '通用',
    icons: [
      { name: 'search', label: '搜索', component: 'Search' },
      { name: 'filter', label: '筛选', component: 'Filter' },
      { name: 'sort', label: '排序', component: 'Sort' },
      { name: 'group', label: '分组', component: 'Box' },
      { name: 'tag', label: '标签', component: 'PriceTag' },
      { name: 'favorite', label: '收藏', component: 'Star' },
      { name: 'setting', label: '设置', component: 'Setting' },
      { name: 'refresh', label: '刷新', component: 'Refresh' },
      { name: 'export', label: '导出', component: 'Upload' },
      { name: 'import', label: '导入', component: 'Download' },
      { name: 'print', label: '打印', component: 'Printer' },
      { name: 'help', label: '帮助', component: 'QuestionFilled' }
    ]
  },
  {
    name: '用户',
    icons: [
      { name: 'user', label: '用户', component: 'User' },
      { name: 'userGroup', label: '用户组', component: 'UserFilled' },
      { name: 'team', label: '团队', component: 'Avatar' },
      { name: 'role', label: '角色', component: 'Briefcase' },
      { name: 'visitor', label: '访客', component: 'Service' },
      { name: 'follow', label: '关注', component: 'StarFilled' },
      { name: 'addUser', label: '添加用户', component: 'CirclePlus' },
      { name: 'invite', label: '邀请', component: 'Promotion' },
      { name: 'member', label: '成员', component: 'User' },
      { name: 'permission', label: '权限', component: 'Checked' },
      { name: 'profile', label: '个人中心', component: 'Avatar' },
      { name: 'logout', label: '登出', component: 'Right' }
    ]
  },
  {
    name: '数据分析',
    icons: [
      { name: 'metric', label: '柱状图', component: 'Histogram' },
      { name: 'lineChart', label: '折线图', component: 'TrendCharts' },
      { name: 'pieChart', label: '饼图', component: 'PieChart' },
      { name: 'ringChart', label: '环形图', component: 'DataLine' },
      { name: 'areaChart', label: '面积图', component: 'DataAnalysis' },
      { name: 'radarChart', label: '雷达图', component: 'Aim' },
      { name: 'funnel', label: '漏斗图', component: 'Filter' },
      { name: 'scatter', label: '散点图', component: 'Connection' },
      { name: 'gauge', label: '仪表盘', component: 'Odometer' },
      { name: 'trend', label: '趋势', component: 'DataLine' },
      { name: 'compare', label: '对比', component: 'SetUp' },
      { name: 'dataset', label: '数据集', component: 'Coin' }
    ]
  },
  {
    name: '文件文档',
    icons: [
      { name: 'file', label: '文件', component: 'Document' },
      { name: 'folder', label: '文件夹', component: 'Folder' },
      { name: 'newFile', label: '新建文件', component: 'DocumentAdd' },
      { name: 'newFolder', label: '新建文件夹', component: 'FolderAdd' },
      { name: 'template', label: '模板', component: 'Box' },
      { name: 'docs', label: '文档', component: 'Files' },
      { name: 'formFile', label: '表格文件', component: 'Tickets' },
      { name: 'demoDoc', label: '演示文档', component: 'DocumentChecked' },
      { name: 'pdf', label: 'PDF', component: 'Reading' },
      { name: 'zip', label: '压缩包', component: 'Suitcase' },
      { name: 'attachment', label: '附件', component: 'Paperclip' },
      { name: 'recycle', label: '回收站', component: 'Delete' }
    ]
  },
  {
    name: '操作反馈',
    icons: [
      { name: 'success', label: '成功', component: 'CircleCheck' },
      { name: 'error', label: '失败', component: 'CircleClose' },
      { name: 'warning', label: '警告', component: 'Warning' },
      { name: 'tips', label: '提示', component: 'QuestionFilled' },
      { name: 'info', label: '信息', component: 'InfoFilled' },
      { name: 'problem', label: '问题', component: 'Help' },
      { name: 'loading', label: '加载中', component: 'Loading' },
      { name: 'done', label: '完成', component: 'Finished' },
      { name: 'read', label: '已读', component: 'Check' },
      { name: 'unread', label: '未读', component: 'Message' },
      { name: 'like', label: '关注', component: 'Star' },
      { name: 'ignore', label: '忽略', component: 'Close' }
    ]
  },
  {
    name: '媒体',
    icons: [
      { name: 'image', label: '图片', component: 'Picture' },
      { name: 'video', label: '视频', component: 'VideoCamera' },
      { name: 'audio', label: '音频', component: 'Headset' },
      { name: 'play', label: '播放', component: 'VideoPlay' },
      { name: 'pause', label: '暂停', component: 'VideoPause' },
      { name: 'stop', label: '停止', component: 'Close' },
      { name: 'record', label: '录制', component: 'Aim' },
      { name: 'camera', label: '摄像头', component: 'Camera' },
      { name: 'microphone', label: '麦克风', component: 'Microphone' },
      { name: 'photo', label: '相机', component: 'CameraFilled' },
      { name: 'crop', label: '截图', component: 'Crop' },
      { name: 'fullscreen', label: '全屏', component: 'FullScreen' }
    ]
  },
  {
    name: '通讯',
    icons: [
      { name: 'email', label: '邮件', component: 'Message' },
      { name: 'sms', label: '短信', component: 'ChatLineRound' },
      { name: 'phone', label: '电话', component: 'Phone' },
      { name: 'mobile', label: '手机', component: 'Cellphone' },
      { name: 'chat', label: '聊天', component: 'ChatRound' },
      { name: 'comment', label: '评论', component: 'Comment' },
      { name: 'notice', label: '通知', component: 'Bell' },
      { name: 'announce', label: '公告', component: 'Notification' },
      { name: 'broadcast', label: '广播', component: 'Promotion' },
      { name: 'message', label: '消息', component: 'ChatDotSquare' },
      { name: 'groupChat', label: '群聊', component: 'Avatar' },
      { name: 'mention', label: '@ 提及', component: 'Position' }
    ]
  },
  {
    name: '安全',
    icons: [
      { name: 'lock', label: '锁定', component: 'Lock' },
      { name: 'unlock', label: '解锁', component: 'Unlock' },
      { name: 'shield', label: '盾牌', component: 'Checked' },
      { name: 'security', label: '安全中心', component: 'CircleCheckFilled' },
      { name: 'key', label: '密钥', component: 'Key' },
      { name: 'fingerprint', label: '指纹', component: 'Pointer' },
      { name: 'verify', label: '验证', component: 'Lock' },
      { name: 'privacy', label: '隐私', component: 'Hide' },
      { name: 'firewall', label: '防火墙', component: 'SetUp' },
      { name: 'risk', label: '风险', component: 'WarnTriangleFilled' },
      { name: 'audit', label: '审计', component: 'List' },
      { name: 'compliance', label: '合规', component: 'Select' }
    ]
  },
  {
    name: '时间日期',
    icons: [
      { name: 'calendar', label: '日历', component: 'Calendar' },
      { name: 'clock', label: '时钟', component: 'Clock' },
      { name: 'dateRange', label: '日期范围', component: 'Calendar' },
      { name: 'today', label: '今天', component: 'AlarmClock' },
      { name: 'yesterday', label: '昨天', component: 'RefreshLeft' },
      { name: 'tomorrow', label: '明天', component: 'RefreshRight' },
      { name: 'week', label: '周', component: 'Timer' },
      { name: 'month', label: '月', component: 'Calendar' },
      { name: 'year', label: '年', component: 'Calendar' },
      { name: 'plan', label: '计划', component: 'Notebook' },
      { name: 'reminder', label: '提醒', component: 'Bell' },
      { name: 'countdown', label: '倒计时', component: 'Stopwatch' }
    ]
  },
  {
    name: '地图定位',
    icons: [
      { name: 'map', label: '地图', component: 'MapLocation' },
      { name: 'locate', label: '定位', component: 'Aim' },
      { name: 'location', label: '位置', component: 'Location' },
      { name: 'route', label: '路线', component: 'Guide' },
      { name: 'navigation', label: '导航', component: 'Position' },
      { name: 'destination', label: '目的地', component: 'Place' },
      { name: 'nearby', label: '周边', component: 'Coordinate' },
      { name: 'region', label: '区域', component: 'LocationInformation' },
      { name: 'marker', label: '标记', component: 'AddLocation' },
      { name: 'metro', label: '地铁', component: 'Location' },
      { name: 'bus', label: '公交', component: 'Van' },
      { name: 'street', label: '街景', component: 'OfficeBuilding' }
    ]
  },
  {
    name: '设备网络',
    icons: [
      { name: 'computer', label: '电脑', component: 'Monitor' },
      { name: 'server', label: '服务器', component: 'Cpu' },
      { name: 'database', label: '数据库', component: 'Coin' },
      { name: 'cloud', label: '云服务', component: 'Cloudy' },
      { name: 'network', label: '网络', component: 'Connection' },
      { name: 'wifi', label: 'Wi-Fi', component: 'Promotion' },
      { name: 'bluetooth', label: '蓝牙', component: 'Link' },
      { name: 'router', label: '路由器', component: 'Platform' },
      { name: 'storage', label: '存储', component: 'Box' },
      { name: 'api', label: 'API', component: 'SetUp' },
      { name: 'terminal', label: '终端', component: 'Monitor' },
      { name: 'scan', label: '扫描', component: 'FullScreen' }
    ]
  },
  {
    name: '电商支付',
    icons: [
      { name: 'cart', label: '购物车', component: 'ShoppingCart' },
      { name: 'goods', label: '商品', component: 'Goods' },
      { name: 'order', label: '订单', component: 'Tickets' },
      { name: 'refund', label: '退货', component: 'Back' },
      { name: 'coupon', label: '优惠券', component: 'Ticket' },
      { name: 'giftCard', label: '礼品卡', component: 'Present' },
      { name: 'wallet', label: '钱包', component: 'Wallet' },
      { name: 'pay', label: '支付', component: 'Money' },
      { name: 'bankCard', label: '银行卡', component: 'CreditCard' },
      { name: 'card', label: '信用卡', component: 'Postcard' },
      { name: 'invoice', label: '发票', component: 'DocumentChecked' },
      { name: 'points', label: '积分', component: 'Coin' }
    ]
  },
  {
    name: '编辑工具',
    icons: [
      { name: 'edit', label: '编辑', component: 'Edit' },
      { name: 'copy', label: '复制', component: 'CopyDocument' },
      { name: 'cut', label: '剪切', component: 'Scissor' },
      { name: 'paste', label: '粘贴', component: 'DocumentCopy' },
      { name: 'delete', label: '删除', component: 'Delete' },
      { name: 'undo', label: '撤销', component: 'RefreshLeft' },
      { name: 'redo', label: '重做', component: 'RefreshRight' },
      { name: 'find', label: '查找', component: 'Search' },
      { name: 'replace', label: '替换', component: 'Switch' },
      { name: 'format', label: '格式刷', component: 'Brush' },
      { name: 'link', label: '链接', component: 'Link' },
      { name: 'code', label: '代码', component: 'SetUp' }
    ]
  },
  {
    name: '箭头方向',
    icons: [
      { name: 'up', label: '上', component: 'ArrowUp' },
      { name: 'down', label: '下', component: 'ArrowDown' },
      { name: 'left', label: '左', component: 'ArrowLeft' },
      { name: 'right', label: '右', component: 'ArrowRight' },
      { name: 'topLeft', label: '上左', component: 'TopLeft' },
      { name: 'topRight', label: '上右', component: 'TopRight' },
      { name: 'bottomLeft', label: '下左', component: 'BottomLeft' },
      { name: 'bottomRight', label: '下右', component: 'BottomRight' },
      { name: 'toTop', label: '向上', component: 'Top' },
      { name: 'toBottom', label: '向下', component: 'Bottom' },
      { name: 'toLeft', label: '向左', component: 'Back' },
      { name: 'toRight', label: '向右', component: 'Right' }
    ]
  },
  {
    name: '品牌 / 社交',
    icons: [
      { name: 'wechat', label: '微信', component: 'ChatRound' },
      { name: 'enterpriseWechat', label: '企业微信', component: 'ChatSquare' },
      { name: 'dingTalk', label: '钉钉', component: 'Promotion' },
      { name: 'weibo', label: '微博', component: 'Share' },
      { name: 'qq', label: 'QQ', component: 'ChatDotRound' },
      { name: 'douyin', label: '抖音', component: 'VideoPlay' },
      { name: 'zhihu', label: '知乎', component: 'Reading' },
      { name: 'baidu', label: '百度', component: 'Search' },
      { name: 'alipay', label: '支付宝', component: 'WalletFilled' },
      { name: 'taobao', label: '淘宝', component: 'ShoppingBag' },
      { name: 'jd', label: '京东', component: 'ShoppingTrolley' },
      { name: 'github', label: 'GitHub', component: 'Platform' }
    ]
  },
  {
    name: '其他扩展',
    icons: [
      { name: 'starLine', label: '星级', component: 'Star' },
      { name: 'likeLine', label: '点赞', component: 'Pointer' },
      { name: 'dislike', label: '点踩', component: 'Bottom' },
      { name: 'shareLine', label: '分享', component: 'Share' },
      { name: 'downloadLine', label: '下载', component: 'Download' },
      { name: 'uploadLine', label: '上传', component: 'Upload' },
      { name: 'backup', label: '备份', component: 'Box' },
      { name: 'restore', label: '恢复', component: 'RefreshLeft' },
      { name: 'sync', label: '同步', component: 'Refresh' },
      { name: 'transfer', label: '传输', component: 'Headset' },
      { name: 'monitor', label: '监控', component: 'Warning' },
      { name: 'alarm', label: '报警', component: 'Bell' },
      { name: 'meter', label: '仪表', component: 'Odometer' },
      { name: 'power', label: '电源', component: 'SwitchButton' },
      { name: 'switch', label: '开关', component: 'Switch' },
      { name: 'slider', label: '滑块', component: 'Operation' },
      { name: 'repo', label: '代码库', component: 'FolderOpened' },
      { name: 'lab', label: '实验室', component: 'FirstAidKit' }
    ]
  }
]
ICON_LIBRARY_GROUPS.push({
  name: `全部图标 ${Object.keys(ElementIcons).length}+`,
  icons: Object.keys(ElementIcons)
    .filter(name => /^[A-Z]/.test(name))
    .map(name => ({
      name,
      label: name,
      component: name
    }))
})

export default {
  name: 'ReportDesigner',
  components: { ...ElementIcons },
  data() {
    return {
      templateCode: '',
      template: {},
      fields: [],
      componentFields: {},
      datasetOptions: [],
      datasetLoading: false,
      design: {},
      components: [],
      filters: [],
      layoutPaddingTop: 0,
      layoutPaddingBottom: 0,
      filterSectionMarginTop: 0,
      filterSectionMarginBottom: 14,
      resultSectionMarginTop: 0,
      resultSectionMarginBottom: 0,
      filterPanelVisible: true,
      resultPanelVisible: true,
      selectedId: '',
      selectedFilterUid: '',
      selectedColumnKey: '',
      tableFieldKeyword: '',
      iconLibraryGroups: ICON_LIBRARY_GROUPS,
      metricIconKeyword: '',
      tableColumnDrag: null,
      resultComponentDrag: null,
      panelComponentDrag: null,
      filterDrag: null,
      draggedCatalog: null,
      draggedField: null,
      fieldKeyword: '',
      saving: false,
      previewing: false,
      publishing: false,
      pendingPreviewPayload: null,
      previewParams: {},
      previewVisible: false,
      previewFields: [],
      previewRows: [],
      previewTotal: 0,
      previewPageNum: 1,
      previewDefaultPageSize: 20,
      previewTableState: {},
      previewComponents: [],
      queryPanelConfig: {
        showDefaultQueryButton: true
      },
      previewAggregateRows: {},
      previewSummaryRows: {},
      previewAnalysisState: {},
      previewAnalysisDrill: {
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
      drillColumnDialog: {
        visible: false,
        loading: false,
        componentId: '',
        columnKey: '',
        metricCode: '',
        metricLabel: '',
        datasetCode: '',
        columns: []
      },
      tableColumnDialog: {
        visible: false,
        title: '列设置',
        subtitle: '',
        scope: '',
        componentId: '',
        columns: []
      },
      previewChartRefs: {},
      previewChartInstances: {},
      historyReady: false,
      undoRestoring: false,
      undoStack: [],
      undoLimit: 60,
      lastDesignSnapshot: '',
      dimDefines: [],
      dimLoading: false,
      dimOptions: {},
      treeSelectProps: { label: 'label', children: 'children' },
      componentCatalog: [
        { type: 'PANEL', label: '面板', icon: 'Grid' },
        { type: 'QUERY_CONDITION', label: '查询条件', icon: 'Filter' },
        { type: 'BUTTON', label: '按钮', icon: 'Pointer' },
        { type: 'METRIC_CARD', label: '指标卡', icon: 'Tickets' },
        { type: 'TABLE', label: '明细表格', icon: 'Grid' },
        { type: 'BAR_CHART', label: '柱状图', icon: 'Histogram' },
        { type: 'LINE_CHART', label: '折线图', icon: 'TrendCharts' },
        { type: 'PIE_CHART', label: '饼图', icon: 'PieChart' },
        { type: 'ANALYSIS_TABLE', label: '分析表格', icon: 'Grid' },
        { type: 'TEXT', label: '文本标题', icon: 'DataAnalysis' }
      ],
      alignOptions: [
        { label: '左', value: 'left' },
        { label: '中', value: 'center' },
        { label: '右', value: 'right' }
      ],
      relativeDateOptions: [
        { label: '今天', value: 'TODAY' },
        { label: '昨天', value: 'YESTERDAY' },
        { label: '一周前', value: 'ONE_WEEK_AGO' },
        { label: '一个月前', value: 'ONE_MONTH_AGO' },
        { label: '本月第一天', value: 'CURRENT_MONTH_START' },
        { label: '本月最后一天', value: 'CURRENT_MONTH_END' },
        { label: '上月第一天', value: 'PREVIOUS_MONTH_START' },
        { label: '上月最后一天', value: 'PREVIOUS_MONTH_END' }
      ],
      dimensionFormatOptions: [
        { label: '原值', value: 'RAW' },
        { label: '年份 YYYY', value: 'YEAR' },
        { label: '月份 YYYY-MM', value: 'MONTH' },
        { label: '日期 YYYY-MM-DD', value: 'DATE' },
        { label: '日期时间', value: 'DATETIME' }
      ],
      columnFormatOptions: [
        { label: '原值', value: 'RAW' },
        { label: '年份 YYYY', value: 'YEAR' },
        { label: '月份 YYYY-MM', value: 'MONTH' },
        { label: '日期 YYYY-MM-DD', value: 'DATE' },
        { label: '日期时间', value: 'DATETIME' },
        { label: '整数', value: 'NUMBER' },
        { label: '两位小数', value: 'NUMBER_2' },
        { label: '金额', value: 'AMOUNT' },
        { label: '百分比', value: 'PERCENT' },
        { label: '百分比*100', value: 'PERCENT_100' }
      ],
      maskPatternOptions: [
        { label: '姓名', value: 'NAME' },
        { label: '手机号', value: 'PHONE' },
        { label: '证件号', value: 'ID_CARD' },
        { label: '邮箱', value: 'EMAIL' },
        { label: '银行卡', value: 'BANK_CARD' },
        { label: '全部隐藏', value: 'FULL' }
      ]
    }
  },
  computed: {
    selectedComponent() {
      return this.findComponentById(this.selectedId)
    },
    previewAnalysisDrillTitle() {
      const component = this.previewAnalysisDrill.component
      const column = this.previewAnalysisDrill.field?.fieldLabel || this.previewAnalysisDrill.field?.fieldName
      const title = component?.title || '分析明细'
      return column ? `${title} - ${column}下钻明细` : title
    },
    previewAnalysisDrillPathText() {
      return this.previewAnalysisDrillPathItems().join(' / ') || '维度路径'
    },
    drillColumnDialogTitle() {
      return this.drillColumnDialog.metricLabel ? `${this.drillColumnDialog.metricLabel} - 下钻列配置` : '下钻列配置'
    },
    selectedFilter() {
      if (!this.selectedFilterUid) {
        return null
      }
      return this.filters.find(item => item.uid === this.selectedFilterUid)
    },
    placedQueryFilterCodes() {
      const codes = this.flatComponents(this.components)
        .filter(component => this.isQueryControlComponent(component))
        .flatMap(component => {
          const filter = this.queryControlFilter(component)
          return [
            component.filterCode,
            filter?.filterCode,
            filter?.fieldName
          ].filter(Boolean)
        })
      return new Set(codes)
    },
    visibleFilterCanvasItems() {
      return this.filters
        .map((filter, sourceIndex) => ({ ...filter, sourceIndex }))
        .filter(filter => !this.placedQueryFilterCodes.has(filter.filterCode || filter.fieldName))
    },
    showPreviewFixedQueryPanel() {
      return !this.flatComponents(this.previewComponents).some(component => component.type === 'QUERY_FILTERS' || this.isQueryControlComponent(component))
    },
    selectedColumn() {
      if (!this.selectedComponent || this.selectedComponent.type !== 'TABLE' || !this.selectedColumnKey) {
        return null
      }
      return (this.selectedComponent.columns || []).find(column => this.columnKey(column) === this.selectedColumnKey)
    },
    selectedAnalysisColumn() {
      if (!this.selectedComponent || this.selectedComponent.type !== 'ANALYSIS_TABLE' || !this.selectedColumnKey) {
        return null
      }
      return this.analysisColumnItems(this.selectedComponent)
        .find(column => column.key === this.selectedColumnKey)
    },
    availableTableFields() {
      if (!this.selectedComponent || this.selectedComponent.type !== 'TABLE') {
        return []
      }
      const selected = new Set(this.selectedComponent.fields || [])
      return this.displayFieldsForComponent(this.selectedComponent).filter(field => !selected.has(field.fieldName))
    },
    filteredAvailableTableFields() {
      const keyword = (this.tableFieldKeyword || '').trim().toLowerCase()
      if (!keyword) {
        return this.availableTableFields
      }
      return this.availableTableFields.filter(field => {
        const label = this.fieldLabel(field).toLowerCase()
        const name = (field.fieldName || '').toLowerCase()
        return label.includes(keyword) || name.includes(keyword)
      })
    },
    safeFields() {
      return this.fields.filter(field => field.visibleFlag !== 0 && !this.isSystemField(field))
    },
    displayFields() {
      return this.safeFields
    },
    selectedComponentFields() {
      return this.fieldsForComponent(this.selectedComponent)
    },
    selectedMetricFields() {
      return this.metricFieldsForComponent(this.selectedComponent)
    },
    selectedDimensionFields() {
      return this.dimensionFieldsForComponent(this.selectedComponent)
    },
    filterFields() {
      return this.safeFields.filter(field => field.filterableFlag !== 0)
    },
    metricFields() {
      const metrics = this.safeFields.filter(field => field.fieldRole === 'METRIC')
      return metrics.length ? metrics : this.safeFields
    },
    dimensionFields() {
      const dimensions = this.safeFields.filter(field => ['DIMENSION', 'ATTRIBUTE'].includes(field.fieldRole))
      return dimensions.length ? dimensions : this.safeFields
    },
    filteredFields() {
      const keyword = this.fieldKeyword.trim().toLowerCase()
      const fields = this.safeFields
      if (!keyword) {
        return fields
      }
      return fields.filter(field => {
        return String(field.fieldName || '').toLowerCase().includes(keyword) ||
          String(field.fieldLabel || '').toLowerCase().includes(keyword)
      })
    },
    analysisTableComponents() {
      return this.flatComponents(this.components).filter(component => component.type === 'ANALYSIS_TABLE')
    },
    detailDatasetOptions() {
      return this.datasetOptions.filter(dataset => dataset.datasetType !== 'AGGREGATED_SQL')
    },
    dimensionSelectorFilters() {
      return this.filters.filter(filter => this.isDimensionSelectorFilter(filter))
    },
    metricIconOptions() {
      const seen = new Set()
      return this.iconLibraryGroups
        .flatMap(group => group.icons)
        .filter(icon => icon?.name && icon?.component)
        .map(icon => ({
          ...icon,
          key: `${icon.name}:${icon.component}`
        }))
        .filter(icon => {
          const key = icon.component
          if (seen.has(key)) {
            return false
          }
          seen.add(key)
          return true
        })
    },
    filteredMetricIconOptions() {
      const keyword = this.metricIconKeyword.trim().toLowerCase()
      const options = this.metricIconOptions
      if (!keyword) {
        return options
      }
      return options.filter(icon =>
        String(icon.name || '').toLowerCase().includes(keyword) ||
        String(icon.label || '').toLowerCase().includes(keyword) ||
        String(icon.component || '').toLowerCase().includes(keyword)
      )
    }
  },
  mounted() {
    this.templateCode = this.$route.params.templateCode
    this.load()
    window.addEventListener('resize', this.resizePreviewCharts)
    window.addEventListener('keydown', this.handleDesignerShortcut)
  },
  beforeUnmount() {
    window.removeEventListener('resize', this.resizePreviewCharts)
    window.removeEventListener('keydown', this.handleDesignerShortcut)
    Object.values(this.previewChartInstances || {}).forEach(chart => chart.dispose())
  },
  watch: {
    components: {
      deep: true,
      handler() {
        this.scheduleDesignHistoryCapture()
      }
    },
    filters: {
      deep: true,
      handler() {
        this.scheduleDesignHistoryCapture()
      }
    },
    layoutPaddingTop() {
      this.scheduleDesignHistoryCapture()
    },
    layoutPaddingBottom() {
      this.scheduleDesignHistoryCapture()
    },
    filterSectionMarginTop() {
      this.scheduleDesignHistoryCapture()
    },
    filterSectionMarginBottom() {
      this.scheduleDesignHistoryCapture()
    },
    resultSectionMarginTop() {
      this.scheduleDesignHistoryCapture()
    },
    resultSectionMarginBottom() {
      this.scheduleDesignHistoryCapture()
    },
    filterPanelVisible() {
      this.scheduleDesignHistoryCapture()
    },
    resultPanelVisible() {
      this.scheduleDesignHistoryCapture()
    },
    queryPanelConfig: {
      deep: true,
      handler() {
        this.scheduleDesignHistoryCapture()
      }
    }
  },
  methods: {
    async load() {
      const schemaRes = await getTemplateDesignSchema(this.templateCode)
      this.design = schemaRes.data?.design || {}
      this.template = schemaRes.data?.template || { templateCode: this.templateCode }
      this.fields = schemaRes.data?.fields || []
      this.componentFields = {}
      this.datasetOptions = []
      const layout = this.parseLayoutConfig(this.design.layoutConfig)
      this.components = layout.components
      this.layoutPaddingTop = layout.paddingTop
      this.layoutPaddingBottom = layout.paddingBottom
      this.filterSectionMarginTop = layout.filterMarginTop
      this.filterSectionMarginBottom = layout.filterMarginBottom
      this.resultSectionMarginTop = layout.resultMarginTop
      this.resultSectionMarginBottom = layout.resultMarginBottom
      this.filterPanelVisible = layout.filterPanelVisible
      this.resultPanelVisible = layout.resultPanelVisible
      this.queryPanelConfig = this.normalizeQueryPanelConfig(layout.queryPanel)
      this.filters = this.normalizeFilters(this.design.filters || [], layout.filterLayout)
      if (!this.components.length && this.shouldUseLegacyComponentRecovery(layout)) {
        this.components = this.designToComponents(this.design)
      }
      this.components = this.normalizeQueryFormPanels(this.components)
      this.components = this.compactResultComponents(this.components)
      await this.loadDimOptionsForFilters()
      this.prefetchComponentDatasets()
      this.resetDesignHistory()
    },
    designHistoryState() {
      return {
        components: this.components,
        filters: this.filters,
        layoutPaddingTop: this.layoutPaddingTop,
        layoutPaddingBottom: this.layoutPaddingBottom,
        filterSectionMarginTop: this.filterSectionMarginTop,
        filterSectionMarginBottom: this.filterSectionMarginBottom,
        resultSectionMarginTop: this.resultSectionMarginTop,
        resultSectionMarginBottom: this.resultSectionMarginBottom,
        filterPanelVisible: this.filterPanelVisible,
        resultPanelVisible: this.resultPanelVisible,
        queryPanelConfig: this.queryPanelConfig,
        selectedId: this.selectedId,
        selectedFilterUid: this.selectedFilterUid,
        selectedColumnKey: this.selectedColumnKey
      }
    },
    deepClone(value) {
      return JSON.parse(JSON.stringify(value))
    },
    cloneDesignHistoryState(state = this.designHistoryState()) {
      return this.deepClone(state)
    },
    designHistorySnapshot() {
      return JSON.stringify(this.designHistoryState())
    },
    resetDesignHistory() {
      const snapshot = this.designHistorySnapshot()
      this.undoStack = [this.cloneDesignHistoryState()]
      this.lastDesignSnapshot = snapshot
      this.historyReady = true
    },
    scheduleDesignHistoryCapture() {
      if (!this.historyReady || this.undoRestoring) {
        return
      }
      this.$nextTick(() => {
        this.captureDesignHistory()
      })
    },
    captureDesignHistory() {
      if (!this.historyReady || this.undoRestoring) {
        return
      }
      const snapshot = this.designHistorySnapshot()
      if (!snapshot || snapshot === this.lastDesignSnapshot) {
        return
      }
      this.undoStack.push(this.cloneDesignHistoryState())
      if (this.undoStack.length > this.undoLimit) {
        this.undoStack.splice(0, this.undoStack.length - this.undoLimit)
      }
      this.lastDesignSnapshot = snapshot
    },
    restoreDesignHistoryState(state) {
      if (!state) {
        return
      }
      this.undoRestoring = true
      this.components = this.deepClone(state.components || [])
      this.filters = this.deepClone(state.filters || [])
      this.layoutPaddingTop = state.layoutPaddingTop || 0
      this.layoutPaddingBottom = state.layoutPaddingBottom || 0
      this.filterSectionMarginTop = state.filterSectionMarginTop || 0
      this.filterSectionMarginBottom = state.filterSectionMarginBottom ?? 14
      this.resultSectionMarginTop = state.resultSectionMarginTop || 0
      this.resultSectionMarginBottom = state.resultSectionMarginBottom || 0
      this.filterPanelVisible = state.filterPanelVisible !== false
      this.resultPanelVisible = state.resultPanelVisible !== false
      this.queryPanelConfig = this.deepClone(state.queryPanelConfig || { showDefaultQueryButton: true })
      this.selectedId = state.selectedId || ''
      this.selectedFilterUid = state.selectedFilterUid || ''
      this.selectedColumnKey = state.selectedColumnKey || ''
      this.$nextTick(() => {
        this.lastDesignSnapshot = this.designHistorySnapshot()
        this.undoRestoring = false
        this.resizePreviewCharts()
      })
    },
    undoDesignChange() {
      if (!this.historyReady || this.undoStack.length <= 1) {
        ElMessage.info('没有可撤回的操作')
        return
      }
      this.undoStack.pop()
      const previous = this.undoStack[this.undoStack.length - 1]
      this.restoreDesignHistoryState(previous)
    },
    isEditableShortcutTarget(target) {
      const tagName = String(target?.tagName || '').toUpperCase()
      return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT' || target?.isContentEditable
    },
    handleDesignerShortcut(event) {
      if (this.handleDesignerKeyboardMove(event)) {
        return
      }
      if (!event || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) {
        return
      }
      if (String(event.key || '').toLowerCase() !== 'z') {
        return
      }
      if (this.previewVisible || this.tableColumnDialog.visible || this.drillColumnDialog.visible || this.isEditableShortcutTarget(event.target)) {
        return
      }
      event.preventDefault()
      this.undoDesignChange()
    },
    keyboardMoveDirection(event) {
      const key = String(event?.key || '')
      const code = String(event?.code || '')
      const map = {
        ArrowUp: { dx: 0, dy: -1 },
        ArrowDown: { dx: 0, dy: 1 },
        ArrowLeft: { dx: -1, dy: 0 },
        ArrowRight: { dx: 1, dy: 0 },
        Numpad8: { dx: 0, dy: -1 },
        Numpad2: { dx: 0, dy: 1 },
        Numpad4: { dx: -1, dy: 0 },
        Numpad6: { dx: 1, dy: 0 }
      }
      return map[key] || map[code] || null
    },
    handleDesignerKeyboardMove(event) {
      const direction = this.keyboardMoveDirection(event)
      if (!direction) {
        return false
      }
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return false
      }
      if (this.previewVisible || this.tableColumnDialog.visible || this.drillColumnDialog.visible || this.isEditableShortcutTarget(event.target)) {
        return false
      }
      const component = this.findComponentById(this.selectedId)
      if (!component) {
        return false
      }
      event.preventDefault()
      this.moveSelectedComponentByKeyboard(component, direction, event.shiftKey ? 5 : 1)
      return true
    },
    moveSelectedComponentByKeyboard(component, direction, multiplier = 1) {
      if (!component || !direction) {
        return
      }
      const parentPanel = this.findParentPanel(component.id)
      const width = Math.max(1, Math.min(Number(component.w) || 4, 12))
      const nextX = Math.max(0, Math.min((Number(component.x) || 0) + direction.dx, 12 - width))
      const snapStep = this.layoutSnapStep(parentPanel)
      const stepPx = snapStep * Math.max(1, Number(multiplier) || 1)
      const nextYPx = this.snapPixel(Math.max(0, this.componentYPx(component, parentPanel) + direction.dy * stepPx), snapStep)
      const unit = parentPanel ? this.panelGridMetrics(parentPanel).rowHeight : 44
      const candidate = {
        ...component,
        x: nextX,
        y: Math.max(0, Math.round(nextYPx / unit)),
        yPx: nextYPx
      }
      const siblings = parentPanel ? (parentPanel.children || []) : this.components
      if (this.hasResultCollision(candidate, siblings.filter(item => item.id !== component.id), parentPanel)) {
        return
      }
      component.x = nextX
      component.yPx = nextYPx
      this.syncLegacyRowFields(component, parentPanel)
      if (parentPanel) {
        parentPanel.children = this.isQueryFormPanel(parentPanel)
          ? this.normalizeQueryFormPanelChildren(parentPanel.children || [])
          : (parentPanel.children || [])
        this.syncPanelHeightChange(parentPanel, { compact: false })
      } else {
        this.components = [...this.components]
      }
      this.selectedId = component.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
      this.$nextTick(this.resizePreviewCharts)
    },
    canUseComponentDataset(component) {
      return ['TABLE', 'METRIC_CARD', 'BAR_CHART', 'LINE_CHART', 'PIE_CHART', 'ANALYSIS_TABLE'].includes(component?.type)
    },
    async ensureDatasetOptions() {
      if (this.datasetOptions.length || this.datasetLoading) {
        return
      }
      this.datasetLoading = true
      try {
        const res = await listReportDatasets({ status: 'ENABLED', pageSize: 500 })
        this.datasetOptions = res.data?.rows || []
      } finally {
        this.datasetLoading = false
      }
    },
    async ensureComponentDatasetFields(component) {
      const datasetCode = component?.datasetCode
      if (!datasetCode || datasetCode === this.template.datasetCode || this.componentFields[datasetCode]) {
        return
      }
      const row = this.datasetOptions.find(item => item.datasetCode === datasetCode)
      let dataset = null
      if (row?.id) {
        const res = await getReportDataset(row.id)
        dataset = res.data
      } else {
        await this.ensureDatasetOptions()
        const found = this.datasetOptions.find(item => item.datasetCode === datasetCode)
        if (found?.id) {
          const res = await getReportDataset(found.id)
          dataset = res.data
        }
      }
      if (dataset?.fields) {
        this.componentFields[datasetCode] = dataset.fields
      }
    },
    prefetchComponentDatasets() {
      const datasetCodes = Array.from(new Set(this.flatComponents(this.components).map(component => component.datasetCode).filter(Boolean)))
      if (!datasetCodes.length) {
        return
      }
      this.ensureDatasetOptions().then(() => {
        datasetCodes.forEach(datasetCode => {
          this.ensureComponentDatasetFields({ datasetCode })
        })
      })
    },
    async onComponentDatasetChange(component) {
      if (!component) {
        return
      }
      await this.ensureComponentDatasetFields(component)
      if (component.type === 'TABLE') {
        component.fields = []
        component.columns = []
        this.selectedColumnKey = ''
      } else if (component.type === 'METRIC_CARD') {
        component.fieldName = ''
        component.label = ''
        this.syncMetricCardConfig(component)
      } else if (this.isChart(component)) {
        component.metrics = []
        component.metricFields = []
        component.fieldName = ''
        this.addChartMetricItem(component)
      } else if (component.type === 'ANALYSIS_TABLE') {
        component.metrics = []
        this.addAnalysisMetricItem(component)
      }
    },
    fieldsForComponent(component) {
      const datasetCode = component?.datasetCode
      const fields = datasetCode && datasetCode !== this.template.datasetCode
        ? (this.componentFields[datasetCode] || [])
        : this.fields
      return fields.filter(field => field.visibleFlag !== 0 && !this.isSystemField(field))
    },
    displayFieldsForComponent(component) {
      return this.fieldsForComponent(component)
    },
    metricFieldsForComponent(component) {
      const fields = this.fieldsForComponent(component)
      const numericFields = fields.filter(field => this.isNumericField(field))
      const metrics = numericFields.filter(field => field.fieldRole === 'METRIC')
      return metrics.length ? metrics : numericFields
    },
    dimensionFieldsForComponent(component) {
      const fields = this.fieldsForComponent(component)
      const dimensions = fields.filter(field => ['DIMENSION', 'ATTRIBUTE'].includes(field.fieldRole))
      return dimensions.length ? dimensions : fields
    },
    isSystemField(field) {
      const name = String(field?.fieldName || '')
      return field?.systemFlag === 1 || ['orgId', 'org_id', 'securityLevel', 'security_level', 'userId', 'user_id', 'deptId', 'dept_id'].includes(name)
    },
    isNumericField(field) {
      const jdbcType = String(field?.jdbcType || '').toUpperCase()
      const javaType = String(field?.javaType || '').toLowerCase()
      return ['BIT', 'TINYINT', 'SMALLINT', 'INTEGER', 'INT', 'BIGINT', 'FLOAT', 'REAL', 'DOUBLE', 'DOUBLE PRECISION', 'NUMERIC', 'DECIMAL', 'NUMBER', 'MONEY'].includes(jdbcType) ||
        javaType.includes('integer') ||
        javaType.includes('long') ||
        javaType.includes('short') ||
        javaType.includes('double') ||
        javaType.includes('float') ||
        javaType.includes('bigdecimal') ||
        javaType.includes('biginteger') ||
        ['int', 'long', 'double', 'float'].includes(javaType)
    },
    shouldUseLegacyComponentRecovery(layout) {
      return !layout?.invalid && Number(layout?.version || 0) < 2
    },
    parseLayoutConfig(value) {
      try {
        const parsed = typeof value === 'string' ? JSON.parse(value || '{}') : value
        const layoutVersion = Number(parsed?.layoutVersion ?? parsed?.version) || 0
        const components = this.normalizePixelLayoutComponents(Array.isArray(parsed?.components)
          ? parsed.components
            .map(component => this.normalizeComponent(component))
            .filter(component => component.type !== 'UNKNOWN')
          : [], null, layoutVersion)
        return {
          components,
          filterLayout: Array.isArray(parsed?.filterLayout) ? parsed.filterLayout : [],
          paddingTop: this.safeLayoutPadding(parsed?.paddingTop ?? parsed?.resultPaddingTop),
          paddingBottom: this.safeLayoutPadding(parsed?.paddingBottom ?? parsed?.resultPaddingBottom),
          filterMarginTop: this.safeSectionMargin(parsed?.filterMarginTop),
          filterMarginBottom: this.safeSectionMargin(parsed?.filterMarginBottom, 14),
          resultMarginTop: this.safeSectionMargin(parsed?.resultMarginTop),
          resultMarginBottom: this.safeSectionMargin(parsed?.resultMarginBottom),
          filterPanelVisible: parsed?.filterPanelVisible !== false,
          resultPanelVisible: parsed?.resultPanelVisible !== false,
          queryPanel: this.normalizeQueryPanelConfig(parsed?.queryPanel),
          version: Number(parsed?.version) || 0,
          layoutVersion,
          invalid: false
        }
      } catch (e) {
        ElMessage.warning('布局配置解析失败，请检查模板布局配置')
        return { components: [], filterLayout: [], paddingTop: 0, paddingBottom: 0, filterMarginTop: 0, filterMarginBottom: 14, resultMarginTop: 0, resultMarginBottom: 0, filterPanelVisible: true, resultPanelVisible: true, queryPanel: this.normalizeQueryPanelConfig(), version: 0, layoutVersion: 0, invalid: true }
      }
    },
    normalizeQueryPanelConfig(config = {}) {
      return {
        showDefaultQueryButton: config?.showDefaultQueryButton !== false
      }
    },
    parseLayout(value) {
      return this.parseLayoutConfig(value).components
    },
    normalizeComponent(component) {
      const normalized = {
        ...component,
        type: this.normalizeComponentType(component)
      }
      normalized.marginTop = this.safeComponentMargin(normalized.marginTop)
      normalized.marginBottom = this.safeComponentMargin(normalized.marginBottom)
      if (normalized.type === 'TABLE') {
        normalized.fields = Array.isArray(normalized.fields) ? normalized.fields : []
        normalized.columns = this.normalizeTableColumns(normalized.columns, normalized.fields)
        normalized.pageSize = this.safeTablePageSize(normalized.pageSize)
      }
      if (normalized.type === 'METRIC_CARD') {
        const metric = this.normalizeMetricCardItem(normalized)
        normalized.fieldName = metric.fieldName
        normalized.aggregate = metric.aggregate
        normalized.iconName = normalized.iconName || 'metric'
        normalized.metricCode = this.metricCardCode(normalized)
        delete normalized.metrics
        delete normalized.metricCodes
        delete normalized.metricGroups
        delete normalized.metricFields
        delete normalized.metricCardChartType
        delete normalized.chartType
        delete normalized.dimensionField
        delete normalized.dimensionFields
        delete normalized.dimensionCode
        delete normalized.dimensionCodes
        delete normalized.dimensionFormatPattern
      }
      if (this.isChart(normalized)) {
        normalized.dimensionFormatPattern = normalized.dimensionFormatPattern || 'RAW'
        normalized.dimensionFields = this.normalizeChartDimensionFields(normalized)
        normalized.metrics = this.normalizeChartMetricItems(normalized)
        if (normalized.type === 'PIE_CHART') {
          normalized.dimensionFields = normalized.dimensionFields.slice(0, 1)
          normalized.metrics = normalized.metrics.slice(0, 1)
        }
        normalized.dimensionAliases = this.normalizeChartDimensionAliases(normalized)
        delete normalized.metricGroups
        normalized.metricFields = this.normalizeChartMetricFields(normalized)
        normalized.dimensionField = normalized.dimensionFields[0] || ''
        normalized.fieldName = normalized.metricFields[0] || ''
      }
      if (normalized.type === 'DIMENSION_SELECTOR') {
        normalized.analysisCodes = Array.isArray(normalized.analysisCodes) ? normalized.analysisCodes : []
        normalized.style = this.normalizeDimensionSelectorDisplayStyle(normalized.style, 'BUTTON')
        normalized.selectedDimensionCodes = Array.isArray(normalized.selectedDimensionCodes) ? normalized.selectedDimensionCodes : []
      }
      if (normalized.type === 'ANALYSIS_TABLE') {
        normalized.analysisCode = normalized.analysisCode || `analysis_${this.shortComponentCode(normalized)}`
        normalized.dimensionSelectorId = normalized.dimensionSelectorId || ''
        delete normalized.dimensionDrillColumns
        normalized.metrics = this.analysisMetricFields(normalized)
        normalized.metricFields = normalized.metrics.map(metric => metric.fieldName).filter(Boolean)
        normalized.defaultSorts = this.normalizeAnalysisSortItems(normalized)
        normalized.defaultSort = this.analysisLegacyDefaultSort(normalized.defaultSorts)
        delete normalized.topN
        normalized.pageSize = this.safeAnalysisPageSize(normalized, normalized.pageSize)
        normalized.showTotal = true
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
        return 'METRIC_CARD'
      }
      return 'UNKNOWN'
    },
    designToComponents(design) {
      const list = []
      ;(design.metrics || []).forEach((metric, index) => {
        list.push({
          id: `metric_${metric.metricCode || index}_${Date.now()}`,
          type: 'METRIC_CARD',
          title: metric.metricLabel || metric.metricCode,
          fieldName: metric.fieldName,
          aggregate: metric.metricType || 'SUM',
          metricCode: metric.metricCode,
          iconName: 'metric',
          x: (index % 4) * 3,
          y: Math.floor(index / 4) * 3,
          w: 3,
          h: 3
        })
      })
      if ((design.columns || []).length) {
        list.push({
          id: `table_${Date.now()}`,
          type: 'TABLE',
          title: '明细表格',
          fields: design.columns.map(item => item.fieldName).filter(Boolean),
          columns: this.normalizeTableColumns(design.columns, design.columns.map(item => item.fieldName).filter(Boolean)),
          aggregate: 'COUNT',
          x: 0,
          y: 6,
          w: 12,
          h: 9,
          heightPx: 360
        })
      }
      return list
    },
    onCatalogDrag(item) {
      this.draggedCatalog = item
      this.draggedField = null
    },
    onFieldDrag(field) {
      this.draggedField = field
      this.draggedCatalog = null
    },
    selectComponentIcon(component, iconName) {
      if (!component || !iconName) {
        return
      }
      component.iconName = iconName
      if (component.type === 'METRIC_CARD') {
        this.syncMetricCardConfig(component)
      }
    },
    selectMetricCardIcon(component, iconName) {
      this.selectComponentIcon(component, iconName)
    },
    componentIconLabel(component, fallback = 'metric') {
      const iconName = component?.iconName || fallback
      const found = this.metricIconOptions.find(icon => icon.name === iconName || icon.component === iconName)
      return found?.label || found?.name || iconName
    },
    isComponentIconSelected(component, icon, fallback = 'metric') {
      const iconName = component?.iconName || fallback
      return iconName === icon?.name || iconName === icon?.component
    },
    buttonIconLabel(component) {
      return this.componentIconLabel(component, 'search')
    },
    isButtonIconSelected(component, icon) {
      return this.isComponentIconSelected(component, icon, 'search')
    },
    metricCardIconLabel(component) {
      return this.componentIconLabel(component, 'metric')
    },
    isMetricCardIconSelected(component, icon) {
      return this.isComponentIconSelected(component, icon, 'metric')
    },
    dropOnCanvas(event) {
      if (!this.draggedCatalog) {
        return
      }
      const component = this.createComponent(this.draggedCatalog)
      this.bindQueryControlFilter(component, this.draggedCatalog)
      const target = this.resultGridPointFromEvent(event, component)
      component.x = target.x
      component.y = target.y
      component.yPx = target.yPx
      component.heightPx = this.componentHeightPx(component)
      this.syncLegacyRowFields(component)
      this.components = this.compactResultComponents([...this.components, component], component.id)
      this.selectedId = component.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
      this.draggedCatalog = null
    },
    dropFieldOnFilterArea() {
      if (!this.draggedField) {
        return
      }
      if (this.draggedField.visibleFlag === 0 || this.draggedField.filterableFlag === 0) {
        ElMessage.warning('该字段不能用于查询条件')
        this.draggedField = null
        return
      }
      const filter = this.createFilterFromField(this.draggedField)
      this.filters.push(filter)
      this.selectedFilterUid = filter.uid
      this.selectedId = ''
      this.selectedColumnKey = ''
      this.draggedField = null
    },
    dropOnFilterArea(event) {
      if (!this.filterPanelVisible) {
        return
      }
      event?.stopPropagation?.()
      if (this.draggedField) {
        this.dropFieldOnFilterArea()
        return
      }
      if (this.filterDrag) {
        this.endFilterDrag()
      }
    },
    handleFilterCanvasDragOver(event) {
      if (!this.filterPanelVisible) {
        return
      }
      event?.preventDefault?.()
      if (!this.filterDrag) {
        return
      }
    },
    startFilterDrag(index) {
      if (this.draggedCatalog || this.draggedField) {
        return
      }
      const filter = this.filters[index]
      if (!filter) {
        return
      }
      if (!this.filterPanelVisible) {
        this.draggedCatalog = this.catalogFromFilter(filter)
        this.selectedFilterUid = filter.uid
        this.selectedId = ''
        this.selectedColumnKey = ''
        return
      }
      this.filterDrag = {
        fromIndex: index,
        overIndex: index
      }
      this.selectedFilterUid = filter.uid
      this.selectedId = ''
      this.selectedColumnKey = ''
    },
    enterFilterDrag(index, event) {
      if (!this.filterPanelVisible) {
        return
      }
      event?.preventDefault?.()
      event?.stopPropagation?.()
      if (!this.filterDrag) {
        return
      }
      this.filterDrag.overIndex = index
    },
    dropFilterDrag(index, event) {
      if (!this.filterPanelVisible) {
        return
      }
      event?.preventDefault?.()
      event?.stopPropagation?.()
      if (this.draggedField) {
        this.dropFieldOnFilterArea()
        return
      }
      if (!this.filterDrag) {
        return
      }
      this.moveFilterTo(this.filterDrag.fromIndex, index)
      this.endFilterDrag()
    },
    endFilterDrag() {
      this.filterDrag = null
      if (this.draggedCatalog?.sourceFilterUid || this.draggedCatalog?.sourceFilterCode) {
        this.draggedCatalog = null
      }
    },
    isDraggingFilter(index) {
      return this.filterDrag?.fromIndex === index
    },
    isFilterDragOver(index) {
      return this.filterDrag?.overIndex === index && this.filterDrag?.fromIndex !== index
    },
    moveFilterTo(fromIndex, toIndex) {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= this.filters.length || toIndex >= this.filters.length || fromIndex === toIndex) {
        return
      }
      const list = [...this.filters]
      const [moved] = list.splice(fromIndex, 1)
      list.splice(toIndex, 0, moved)
      this.filters = this.renumberFilters(list)
    },
    renumberFilters(filters) {
      return (filters || []).map((filter, index) => ({
        ...filter,
        sortNo: index
      }))
    },
    catalogFromFilter(filter) {
      const type = 'QUERY_CONDITION'
      const catalog = this.catalogByType(type) || {}
      return {
        ...catalog,
        type,
        label: filter?.filterLabel || catalog.label || '查询条件',
        sourceFilterUid: filter?.uid || '',
        sourceFilterCode: filter?.filterCode || filter?.fieldName || ''
      }
    },
    dropFieldOnComponent(component) {
      if (!this.draggedField) {
        return
      }
      if (this.draggedField.visibleFlag === 0) {
        ElMessage.warning('隐藏字段不能用于报表展示')
        this.draggedField = null
        return
      }
      if (component.type === 'TABLE') {
        component.fields = Array.from(new Set([...(component.fields || []), this.draggedField.fieldName]))
        this.syncTableColumns(component)
      } else if (this.isChart(component)) {
        component.metrics = Array.isArray(component.metrics) ? component.metrics : this.normalizeChartMetricItems(component)
        const emptyMetric = component.metrics.find(metric => !metric.fieldName)
        if (emptyMetric) {
          emptyMetric.fieldName = this.draggedField.fieldName
          emptyMetric.aggregate = emptyMetric.aggregate || component.aggregate || 'SUM'
          emptyMetric.label = emptyMetric.label || this.resolveFieldLabel(this.draggedField.fieldName)
        } else {
          component.metrics.push({
          uid: `chart_item_${Date.now()}_${component.metrics.length}`,
          fieldName: this.draggedField.fieldName,
          aggregate: component.aggregate || 'SUM',
          label: this.resolveFieldLabel(this.draggedField.fieldName)
        })
        }
        this.syncChartMetricConfig(component)
      } else if (component.type === 'METRIC_CARD') {
        component.fieldName = this.draggedField.fieldName
        component.aggregate = component.aggregate || 'SUM'
        this.syncMetricCardConfig(component)
      } else if (['PANEL', 'BUTTON', 'QUERY_FILTERS'].includes(component.type)) {
        ElMessage.warning('面板和按钮不绑定展示字段')
      } else {
        component.fieldName = this.draggedField.fieldName
        component.title = component.title || this.draggedField.fieldLabel || this.draggedField.fieldName
      }
      this.draggedField = null
      this.selectedId = component.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
    },
    startResultComponentDrag(index, event = null) {
      if (this.draggedCatalog || this.draggedField) {
        return
      }
      const component = this.components[index]
      const dragOffset = this.resultDragPointerOffset(event, component)
      this.resultComponentDrag = {
        fromIndex: index,
        overIndex: index,
        offsetX: dragOffset.x,
        offsetY: dragOffset.y,
        target: component ? { x: Number(component.x) || 0, y: Number(component.y) || 0 } : null
      }
      if (component) {
        this.selectedId = component.id
        this.selectedFilterUid = ''
        this.selectedColumnKey = ''
      }
    },
    enterResultComponentDrag(index, event) {
      if (!this.resultComponentDrag) {
        return
      }
      this.resultComponentDrag.overIndex = index
      this.updateResultDragTarget(event)
    },
    dropResultComponentDrag(index, component, event) {
      if (this.draggedField) {
        this.dropFieldOnComponent(component)
        return
      }
      if (!this.resultComponentDrag) {
        return
      }
      this.updateResultDragTarget(event)
      this.moveResultComponentToGrid(this.resultComponentDrag.fromIndex, this.resultComponentDrag.target)
      this.endResultComponentDrag()
    },
    handleResultCanvasDragOver(event) {
      if (!this.resultComponentDrag) {
        return
      }
      this.updateResultDragTarget(event)
    },
    dropOnResultCanvas(event) {
      if (this.draggedCatalog) {
        const component = this.createComponent(this.draggedCatalog)
        this.bindQueryControlFilter(component, this.draggedCatalog)
        const target = this.resultGridPointFromEvent(event, component)
        component.x = target.x
        component.y = target.y
        component.yPx = target.yPx
        component.heightPx = this.componentHeightPx(component)
        this.syncLegacyRowFields(component)
        this.components = this.compactResultComponents([...this.components, component], component.id)
        this.selectedId = component.id
        this.selectedFilterUid = ''
        this.selectedColumnKey = ''
        this.draggedCatalog = null
        return
      }
      if (!this.resultComponentDrag) {
        return
      }
      this.updateResultDragTarget(event)
      this.moveResultComponentToGrid(this.resultComponentDrag.fromIndex, this.resultComponentDrag.target)
      this.endResultComponentDrag()
    },
    dropOnPanel(panel, event) {
      if (!panel || panel.type !== 'PANEL') {
        return
      }
      panel.children = Array.isArray(panel.children) ? panel.children : []
      if (this.panelComponentDrag && this.panelComponentDrag.panelId === panel.id) {
        this.updatePanelDragTarget(panel, event)
        this.movePanelComponentToGrid(panel, this.panelComponentDrag.childId, this.panelComponentDrag.target)
        this.endPanelComponentDrag()
        return
      }
      if (this.resultComponentDrag) {
        const draggedComponent = this.components[this.resultComponentDrag.fromIndex]
        if (draggedComponent?.type === 'PANEL' || draggedComponent?.id === panel.id) {
          this.updateResultDragTarget(event)
          this.moveResultComponentToGrid(this.resultComponentDrag.fromIndex, this.resultComponentDrag.target)
          this.endResultComponentDrag()
          return
        }
        this.moveExistingComponentIntoPanel(panel, event)
        return
      }
      if (this.draggedCatalog) {
        this.addCatalogComponentToPanel(panel, event)
        return
      }
      if (this.draggedField) {
        ElMessage.warning('请先拖入组件，再把字段拖到面板内组件上')
      }
    },
    addCatalogComponentToPanel(panel, event) {
      if (!panel || panel.type !== 'PANEL' || !this.draggedCatalog) {
        return
      }
      if (this.draggedCatalog.type === 'PANEL') {
        ElMessage.warning('面板内暂不支持继续嵌套面板')
        this.draggedCatalog = null
        return
      }
      const child = this.createComponent(this.draggedCatalog)
      this.bindQueryControlFilter(child, this.draggedCatalog)
      const target = this.panelGridPointFromEvent(event, child, panel, { alignPointerToCenter: true })
      child.x = target.x
      child.y = target.y
      child.yPx = this.snapPixel(target.yPx ?? (Number(target.y) || 0) * this.panelGridMetrics(panel).rowHeight, this.layoutSnapStep(panel))
      child.heightPx = this.componentHeightPx(child, panel)
      child.w = Math.min(Number(child.w) || 4, 12)
      child.marginTop = 0
      this.syncLegacyRowFields(child, panel)
      panel.children = this.isQueryFormPanel(panel)
        ? this.normalizeQueryFormPanelChildren([...(panel.children || []), child])
        : this.resolveManualResultMove([...(panel.children || []), child], child.id, panel)
      this.syncPanelHeightChange(panel)
      this.selectedId = child.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
      this.draggedCatalog = null
    },
    moveExistingComponentIntoPanel(panel, event) {
      if (!panel || panel.type !== 'PANEL' || !this.resultComponentDrag) {
        return
      }
      const fromIndex = this.resultComponentDrag.fromIndex
      const component = this.components[fromIndex]
      if (!component) {
        this.endResultComponentDrag()
        return
      }
      if (component.id === panel.id) {
        ElMessage.warning('不能把面板自身拖入面板')
        this.endResultComponentDrag()
        return
      }
      if (component.type === 'PANEL') {
        ElMessage.warning('面板内暂不支持继续嵌套面板')
        this.endResultComponentDrag()
        return
      }
      const target = this.panelGridPointFromEvent(event, component, panel, { alignPointerToCenter: true })
      const width = Math.max(1, Math.min(Number(component.w) || 4, 12))
      const moved = {
        ...component,
        x: Math.max(0, Math.min(Number(target.x) || 0, 12 - width)),
        y: Math.max(0, Number(target.y) || 0),
        yPx: this.snapPixel(target.yPx ?? (Number(target.y) || 0) * this.panelGridMetrics(panel).rowHeight, this.layoutSnapStep(panel)),
        heightPx: this.componentHeightPx(component, panel),
        w: width,
        marginTop: 0
      }
      this.syncLegacyRowFields(moved, panel)
      panel.children = this.isQueryFormPanel(panel)
        ? this.normalizeQueryFormPanelChildren([...(panel.children || []), moved])
        : this.resolveManualResultMove([...(panel.children || []), moved], moved.id, panel)
      this.components.splice(fromIndex, 1)
      this.syncPanelHeightChange(panel)
      this.selectedId = moved.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
      this.endResultComponentDrag()
    },
    startPanelComponentDrag(panel, child, event = null) {
      if (this.draggedCatalog || this.draggedField) {
        return
      }
      if (!panel || !child) {
        return
      }
      const dragOffset = this.panelDragPointerOffset(event, child, panel)
      this.panelComponentDrag = {
        panelId: panel.id,
        childId: child.id,
        offsetX: dragOffset.x,
        offsetY: dragOffset.y,
        target: { x: Number(child.x) || 0, y: Number(child.y) || 0 }
      }
      this.selectedId = child.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
    },
    enterPanelComponentDrag(panel, child, event) {
      if (this.draggedField) {
        return
      }
      if (!this.panelComponentDrag || this.panelComponentDrag.panelId !== panel?.id) {
        return
      }
      this.updatePanelDragTarget(panel, event, child)
    },
    dropPanelComponentDrag(panel, child, event) {
      if (this.draggedField) {
        this.dropFieldOnComponent(child)
        return
      }
      if (this.draggedCatalog) {
        this.addCatalogComponentToPanel(panel, event)
        return
      }
      if (this.resultComponentDrag) {
        const draggedComponent = this.components[this.resultComponentDrag.fromIndex]
        if (draggedComponent?.type === 'PANEL' || draggedComponent?.id === panel?.id) {
          this.updateResultDragTarget(event)
          this.moveResultComponentToGrid(this.resultComponentDrag.fromIndex, this.resultComponentDrag.target)
          this.endResultComponentDrag()
          return
        }
        this.moveExistingComponentIntoPanel(panel, event)
        return
      }
      if (!this.panelComponentDrag || this.panelComponentDrag.panelId !== panel?.id) {
        return
      }
      this.updatePanelDragTarget(panel, event, child)
      this.movePanelComponentToGrid(panel, this.panelComponentDrag.childId, this.panelComponentDrag.target)
      this.endPanelComponentDrag()
    },
    handlePanelWorkspaceDragOver(panel, event) {
      if (!this.panelComponentDrag || this.panelComponentDrag.panelId !== panel?.id) {
        return
      }
      this.updatePanelDragTarget(panel, event)
    },
    updatePanelDragTarget(panel, event, fallbackComponent = null) {
      if (!this.panelComponentDrag || !event) {
        return
      }
      const draggingChild = this.findComponentById(this.panelComponentDrag.childId, panel?.children || [])
      this.panelComponentDrag.target = this.panelGridPointFromEvent(event, draggingChild || fallbackComponent, panel, {
        offsetX: this.panelComponentDrag.offsetX,
        offsetY: this.panelComponentDrag.offsetY
      })
    },
    movePanelComponentToGrid(panel, childId, target) {
      const index = (panel.children || []).findIndex(child => child.id === childId)
      if (index < 0 || !target) {
        return
      }
      const child = panel.children[index]
      const width = Math.max(1, Math.min(Number(child.w) || 4, 12))
      const moved = {
        ...child,
        x: Math.max(0, Math.min(Number(target.x) || 0, 12 - width)),
        y: Math.max(0, Number(target.y) || 0),
        yPx: this.snapPixel(target.yPx ?? (Number(target.y) || 0) * this.panelGridMetrics(panel).rowHeight, this.layoutSnapStep(panel)),
        heightPx: this.componentHeightPx(child, panel),
        w: width
      }
      this.syncLegacyRowFields(moved, panel)
      const next = [...panel.children]
      next.splice(index, 1, moved)
      panel.children = this.isQueryFormPanel(panel)
        ? this.normalizeQueryFormPanelChildren(next)
        : this.resolveManualResultMove(next, moved.id, panel)
      this.syncPanelHeightChange(panel)
      this.selectedId = moved.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
    },
    endPanelComponentDrag() {
      this.panelComponentDrag = null
    },
    isDraggingPanelComponent(panel, child) {
      return Boolean(this.panelComponentDrag && this.panelComponentDrag.panelId === panel?.id && this.panelComponentDrag.childId === child?.id)
    },
    isPanelComponentDragOver(panel, child) {
      if (!this.panelComponentDrag || this.panelComponentDrag.panelId !== panel?.id || !this.panelComponentDrag.target) {
        return false
      }
      return Number(child.x) === this.panelComponentDrag.target.x && this.componentYPx(child, panel) === this.snapPixel(this.panelComponentDrag.target.yPx ?? (Number(this.panelComponentDrag.target.y) || 0) * this.panelGridMetrics(panel).rowHeight, this.layoutSnapStep(panel))
    },
    panelGridPointFromEvent(event, component, panel = null, options = {}) {
      const grid = event.currentTarget?.closest?.('.panel-workspace') || event.currentTarget
      const rect = grid.getBoundingClientRect()
      const metrics = this.panelGridMetrics(panel)
      const columnGap = metrics.columnGap
      const columnWidth = (rect.width - columnGap * 11) / 12
      const width = Math.max(1, Math.min(Number(component?.w) || 4, 12))
      const offsetX = Number.isFinite(Number(options.offsetX)) ? Number(options.offsetX) : 0
      const x = Math.max(0, Math.min(Math.floor((event.clientX - rect.left - offsetX) / (columnWidth + columnGap)), 12 - width))
      const pointerY = event.clientY - rect.top
      const offsetY = Number.isFinite(Number(options.offsetY))
        ? Number(options.offsetY)
        : (options.alignPointerToCenter ? this.componentHeightPx(component, panel) / 2 : 0)
      const yPx = this.snapPixel(pointerY - offsetY, this.layoutSnapStep(panel))
      return { x, y: Math.max(0, Math.round(yPx / metrics.rowHeight)), yPx }
    },
    resultDragPointerOffset(event, component) {
      return this.dragPointerOffset(event, component)
    },
    panelDragPointerOffset(event, component) {
      return this.dragPointerOffset(event, component)
    },
    dragPointerOffset(event, component) {
      if (!event?.currentTarget?.getBoundingClientRect) {
        return {
          x: 0,
          y: this.componentHeightPx(component) / 2
        }
      }
      const rect = event.currentTarget.getBoundingClientRect()
      return {
        x: Math.max(0, Math.min(event.clientX - rect.left, rect.width)),
        y: Math.max(0, Math.min(event.clientY - rect.top, rect.height))
      }
    },
    updateResultDragTarget(event) {
      if (!this.resultComponentDrag || !event) {
        return
      }
      const component = this.components[this.resultComponentDrag.fromIndex]
      if (!component) {
        return
      }
      this.resultComponentDrag.target = this.resultGridPointFromEvent(event, component)
    },
    resultGridPointFromEvent(event, component) {
      const grid = event?.currentTarget?.closest?.('.canvas-grid') ||
        event?.target?.closest?.('.canvas-grid') ||
        event?.target?.closest?.('.result-canvas')?.querySelector?.('.canvas-grid') ||
        event?.currentTarget?.querySelector?.('.canvas-grid') ||
        event?.currentTarget
      if (!grid?.getBoundingClientRect) {
        return {
          x: Math.max(0, Math.min(Number(component?.x) || 0, 12 - Math.max(1, Math.min(Number(component?.w) || 4, 12)))),
          y: Math.max(0, Number(component?.y) || 0),
          yPx: this.componentYPx(component)
        }
      }
      const rect = grid.getBoundingClientRect()
      const columnGap = 12
      const columnWidth = (rect.width - columnGap * 11) / 12
      const width = Math.max(1, Math.min(Number(component?.w) || 4, 12))
      const offsetX = Number.isFinite(Number(this.resultComponentDrag?.offsetX)) ? Number(this.resultComponentDrag.offsetX) : 0
      const x = Math.max(0, Math.min(Math.floor((event.clientX - rect.left - offsetX) / (columnWidth + columnGap)), 12 - width))
      const offsetY = Number.isFinite(Number(this.resultComponentDrag?.offsetY))
        ? Number(this.resultComponentDrag.offsetY)
        : this.componentHeightPx(component) / 2
      const yPx = this.snapPixel(event.clientY - rect.top - offsetY)
      return { x, y: Math.max(0, Math.round(yPx / 44)), yPx }
    },
    safeLayoutPadding(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 0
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
    isSpacingConfigurableComponent(component) {
      return Boolean(component)
    },
    safeSectionMargin(value, fallback = 0) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return fallback
      }
      return Math.max(0, Math.min(Math.floor(number), 96))
    },
    snapPixel(value, step = 8) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return 0
      }
      return Math.max(0, Math.round(number / step) * step)
    },
    layoutSnapStep(parentPanel = null) {
      if (!parentPanel) {
        return 8
      }
      return Math.max(1, this.panelGridMetrics(parentPanel).rowHeight)
    },
    safeComponentHeightPx(value, fallback = 132) {
      const number = Number(value)
      if (!Number.isFinite(number)) {
        return fallback
      }
      return Math.max(24, Math.min(Math.round(number), 4000))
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
        const isQueryFormChild = this.isQueryFormPanel(parentPanel)
        const metrics = this.panelGridMetrics(parentPanel)
        const rows = isQueryFormChild
          ? this.queryFormChildRowHeight(component)
          : this.panelComponentRowHeight(component, parentPanel)
        const offset = isQueryFormChild ? 0 : 8
        return Math.max(this.componentMinHeightPx(component, parentPanel), rows * metrics.rowHeight - offset - margin)
      }
      const rows = this.componentRowHeight(component, this.defaultComponentHeight(component))
      return Math.max(this.componentMinHeightPx(component, null), rows * 44 - margin)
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
        return Math.max(0, (Number(component?.y) || 0) * metrics.rowHeight)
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
    filterSectionStyle() {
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
    resultGridStyle() {
      return {
        gap: '0 12px',
        gridAutoRows: '1px',
        paddingTop: `${this.safeLayoutPadding(this.layoutPaddingTop)}px`,
        paddingBottom: `${this.safeLayoutPadding(this.layoutPaddingBottom)}px`
      }
    },
    previewGridStyle() {
      return {
        gap: '0 12px',
        gridAutoRows: '1px',
        paddingTop: `${this.safeLayoutPadding(this.layoutPaddingTop)}px`,
        paddingBottom: `${this.safeLayoutPadding(this.layoutPaddingBottom)}px`
      }
    },
    onLayoutPaddingChange() {
      this.layoutPaddingTop = this.safeLayoutPadding(this.layoutPaddingTop)
      this.layoutPaddingBottom = this.safeLayoutPadding(this.layoutPaddingBottom)
      this.$nextTick(this.resizePreviewCharts)
    },
    onSectionMarginChange() {
      this.filterSectionMarginTop = this.safeSectionMargin(this.filterSectionMarginTop)
      this.filterSectionMarginBottom = this.safeSectionMargin(this.filterSectionMarginBottom, 14)
      this.resultSectionMarginTop = this.safeSectionMargin(this.resultSectionMarginTop)
      this.resultSectionMarginBottom = this.safeSectionMargin(this.resultSectionMarginBottom)
      this.$nextTick(this.resizePreviewCharts)
    },
    endResultComponentDrag() {
      this.resultComponentDrag = null
    },
    isDraggingResultComponent(component) {
      if (!this.resultComponentDrag) {
        return false
      }
      return this.components[this.resultComponentDrag.fromIndex]?.id === component.id
    },
    isResultComponentDragOver(component) {
      if (!this.resultComponentDrag || !this.resultComponentDrag.target) {
        return false
      }
      return Number(component.x) === this.resultComponentDrag.target.x && Number(component.y) === this.resultComponentDrag.target.y
    },
    moveResultComponentTo(fromIndex, toIndex) {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= this.components.length || toIndex >= this.components.length || fromIndex === toIndex) {
        return
      }
      const list = [...this.components]
      const [moved] = list.splice(fromIndex, 1)
      list.splice(toIndex, 0, moved)
      this.components = this.reflowComponents(list)
    },
    moveResultComponentToGrid(fromIndex, target) {
      const component = this.components[fromIndex]
      if (!component || !target) {
        return
      }
      const width = Math.max(1, Math.min(Number(component.w) || 4, 12))
      const moved = {
        ...component,
        x: Math.max(0, Math.min(Number(target.x) || 0, 12 - width)),
        y: Math.max(0, Number(target.y) || 0),
        yPx: this.snapPixel(target.yPx ?? (Number(target.y) || 0) * 44)
      }
      this.syncLegacyRowFields(moved)
      const next = [...this.components]
      next.splice(fromIndex, 1, moved)
      this.components = this.resolveManualResultMove(next, moved.id)
    },
    resolveManualResultMove(components, movedId, parentPanel = null) {
      const normalized = (components || []).map(component => {
        const rect = this.resultRect(component, parentPanel)
        return {
          ...component,
          x: rect.x,
          y: rect.y,
          yPx: rect.yPx,
          w: rect.w,
          h: component.type === 'PANEL' && component.heightMode !== 'FIXED' ? component.h : rect.h,
          heightPx: rect.heightPx
        }
      })
      const moved = normalized.find(component => component.id === movedId)
      if (!moved) {
        return normalized
      }
      const others = normalized
        .filter(component => component.id !== movedId)
        .sort((a, b) => this.componentYPx(a) - this.componentYPx(b) || (Number(a.x) || 0) - (Number(b.x) || 0))
      if (!this.shouldKeepManualMovedPosition(moved, parentPanel)) {
        const movedPosition = this.findAvailableResultPosition(moved, others, { x: moved.x, y: moved.y, yPx: moved.yPx }, parentPanel)
        moved.x = movedPosition.x
        moved.y = movedPosition.y
        moved.yPx = movedPosition.yPx
      }
      this.syncLegacyRowFields(moved, parentPanel)
      const placed = [moved]
      const resolved = [moved]
      others.forEach(component => {
        const next = { ...component }
        if (this.hasResultCollision(next, placed, parentPanel)) {
          const position = this.findAvailableResultPosition(next, placed, { x: next.x, y: next.y, yPx: next.yPx }, parentPanel)
          next.x = position.x
          next.y = position.y
          next.yPx = position.yPx
          this.syncLegacyRowFields(next, parentPanel)
        }
        placed.push(next)
        resolved.push(next)
      })
      return resolved.sort((a, b) => this.componentYPx(a) - this.componentYPx(b) || (Number(a.x) || 0) - (Number(b.x) || 0))
    },
    shouldKeepManualMovedPosition(component, parentPanel = null) {
      if (parentPanel) {
        return false
      }
      const width = Math.max(1, Math.min(Number(component?.w) || 4, 12))
      return component?.type === 'PANEL' || width >= 12
    },
    onComponentSizeChange(component) {
      if (!component) {
        return
      }
      const parentPanel = this.findParentPanel(component.id)
      const isQueryControl = this.isQueryControlComponent(component)
      const isQueryFormChild = isQueryControl && this.isQueryFormPanel(parentPanel)
      const minWidth = this.isQueryControlComponent(component) ? 3 : 1
      const width = Math.max(minWidth, Math.min(Number(component.w) || (isQueryControl ? 3 : 4), 12))
      component.w = width
      component.heightPx = isQueryFormChild
        ? this.componentMinHeightPx(component, parentPanel)
        : this.safeComponentHeightPx(component.heightPx, this.legacyComponentHeightPx(component, parentPanel))
      component.x = Math.max(0, Math.min(Number(component.x) || 0, 12 - width))
      component.yPx = this.snapPixel(component.yPx ?? (Number(component.y) || 0) * (parentPanel ? this.panelGridMetrics(parentPanel).rowHeight : 44), this.layoutSnapStep(parentPanel))
      this.syncLegacyRowFields(component, parentPanel)
      if (parentPanel) {
        parentPanel.children = this.isQueryFormPanel(parentPanel)
          ? this.normalizeQueryFormPanelChildren(parentPanel.children || [])
          : this.resolveManualResultMove(parentPanel.children || [], component.id, parentPanel)
        this.syncPanelHeightChange(parentPanel)
        this.$nextTick(this.resizePreviewCharts)
        return
      }
      this.components = this.compactResultComponents(this.components)
      this.$nextTick(this.resizePreviewCharts)
    },
    onPanelPurposeChange(component) {
      if (!component || component.type !== 'PANEL') {
        return
      }
      component.panelPurpose = this.normalizePanelPurpose(component)
      if (component.panelPurpose === 'QUERY_FORM') {
        component.title = component.title || '查询条件'
        component.panelStyle = 'plain'
        component.padding = this.safePanelPadding(component.padding ?? 12)
        component.children = this.normalizeQueryFormPanelChildren(component.children || [])
      }
      this.syncPanelHeightChange(component)
    },
    onPanelGridMetricChange(component) {
      if (!component || component.type !== 'PANEL') {
        return
      }
      component.gridRowHeight = this.safePanelGridRowHeight(component.gridRowHeight)
      component.gridRowGap = this.safePanelGridGap(component.gridRowGap)
      component.gridColumnGap = this.safePanelGridGap(component.gridColumnGap)
      this.syncPanelHeightChange(component)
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
          }
        }
        return next
      })
    },
    normalizeQueryFormPanelChildren(children = []) {
      const queryFormPanel = { type: 'PANEL', panelPurpose: 'QUERY_FORM' }
      const normalized = (children || []).map(child => {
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
        next.yPx = this.snapPixel(next.yPx ?? (Number(next.y) || 0) * this.panelGridMetrics(queryFormPanel).rowHeight, this.panelGridMetrics(queryFormPanel).rowHeight)
        next.heightPx = this.componentHeightPx(next, queryFormPanel)
        next.y = Math.max(0, Math.round(next.yPx / this.panelGridMetrics(queryFormPanel).rowHeight))
        return next
      })
      return this.compactQueryFormPanelChildren(normalized)
    },
    compactQueryFormPanelChildren(children = []) {
      if (!Array.isArray(children) || !children.length) {
        return []
      }
      const panel = { type: 'PANEL', panelPurpose: 'QUERY_FORM' }
      const metrics = this.panelGridMetrics(panel)
      const rowHeight = metrics.rowHeight
      const rowOccupancy = []
      const sorted = [...children].sort((a, b) => {
        const ay = this.componentYPx(a, panel)
        const by = this.componentYPx(b, panel)
        if (ay !== by) {
          return ay - by
        }
        return (Number(a.x) || 0) - (Number(b.x) || 0)
      })
      return sorted.map(child => {
        const next = { ...child }
        const width = Math.max(this.isQueryControlComponent(next) ? 3 : 1, Math.min(Number(next.w) || (this.isQueryControlComponent(next) ? 3 : 2), 12))
        const heightRows = Math.max(1, this.queryFormChildRowHeight(next))
        const maxX = Math.max(0, 12 - width)
        const preferredX = next.type === 'BUTTON'
          ? maxX
          : Math.max(0, Math.min(Number(next.x) || 0, maxX))
        const preferredRow = Math.max(0, Math.round(this.componentYPx(next, panel) / rowHeight))
        const position = this.findQueryFormChildPosition(rowOccupancy, preferredX, width, heightRows, preferredRow)
        next.x = position.x
        next.y = position.row
        next.yPx = position.row * rowHeight
        next.w = width
        next.h = heightRows
        next.heightPx = heightRows * rowHeight
        next.marginTop = 0
        next.marginBottom = 0
        this.reserveQueryFormRows(rowOccupancy, position.row, position.x, width, heightRows)
        return next
      })
    },
    findQueryFormChildPosition(rowOccupancy, preferredX, width, heightRows, preferredRow = 0) {
      const maxX = Math.max(0, 12 - width)
      const startRow = Math.max(0, Math.floor(Number(preferredRow) || 0))
      const xCandidates = this.resultXSearchCandidates(maxX, preferredX)
      for (let row = 0; row <= startRow; row += 1) {
        for (const x of xCandidates) {
          if (this.canPlaceQueryFormChild(rowOccupancy, row, x, width, heightRows)) {
            return { row, x }
          }
        }
      }
      for (let row = startRow + 1; row < startRow + 24; row += 1) {
        for (const x of xCandidates) {
          if (this.canPlaceQueryFormChild(rowOccupancy, row, x, width, heightRows)) {
            return { row, x }
          }
        }
      }
      return { row: startRow, x: Math.max(0, Math.min(preferredX, maxX)) }
    },
    canPlaceQueryFormChild(rowOccupancy, row, x, width, heightRows) {
      for (let rowOffset = 0; rowOffset < heightRows; rowOffset += 1) {
        const used = rowOccupancy[row + rowOffset] || []
        const collides = used.some(range => x < range.end && x + width > range.start)
        if (collides) {
          return false
        }
      }
      return true
    },
    reserveQueryFormRows(rowOccupancy, row, x, width, heightRows) {
      for (let rowOffset = 0; rowOffset < heightRows; rowOffset += 1) {
        const targetRow = row + rowOffset
        rowOccupancy[targetRow] = rowOccupancy[targetRow] || []
        rowOccupancy[targetRow].push({ start: x, end: x + width })
      }
    },
    onComponentMarginChange(component) {
      if (!component) {
        return
      }
      component.marginTop = this.safeComponentMargin(component.marginTop)
      component.marginBottom = this.safeComponentMargin(component.marginBottom)
      this.$nextTick(this.resizePreviewCharts)
    },
    compactResultComponents(components, priorityId = '', parentPanel = null) {
      if (!Array.isArray(components) || !components.length) {
        return []
      }
      const sorted = [...components].sort((a, b) => {
        if (priorityId && a.id === priorityId) {
          return -1
        }
        if (priorityId && b.id === priorityId) {
          return 1
        }
        const ay = this.componentYPx(a)
        const by = this.componentYPx(b)
        if (ay !== by) {
          return ay - by
        }
        return (Number(a.x) || 0) - (Number(b.x) || 0)
      })
      const compacted = []
      sorted.forEach(component => {
      const rect = this.resultRect(component, parentPanel)
      const next = {
        ...component,
        x: rect.x,
        y: rect.y,
        yPx: rect.yPx,
        w: rect.w,
        h: component.type === 'PANEL' && component.heightMode !== 'FIXED' ? component.h : rect.h,
        heightPx: rect.heightPx
      }
        const preferred = priorityId && component.id === priorityId ? { x: rect.x, y: rect.y, yPx: rect.yPx } : null
        const position = this.findAvailableResultPosition(next, compacted, preferred, parentPanel)
        next.x = position.x
        next.y = position.y
        next.yPx = position.yPx
        this.syncLegacyRowFields(next, parentPanel)
        compacted.push(next)
      })
      return compacted.sort((a, b) => {
        const ay = this.componentYPx(a)
        const by = this.componentYPx(b)
        if (ay !== by) {
          return ay - by
        }
        return (Number(a.x) || 0) - (Number(b.x) || 0)
      })
    },
    findAvailableResultPosition(component, placed, preferred = null, parentPanel = null) {
      const rect = this.resultRect(component, parentPanel)
      const unit = parentPanel ? this.panelGridMetrics(parentPanel).rowHeight : 44
      const snapStep = this.layoutSnapStep(parentPanel)
      const maxX = Math.max(0, 12 - rect.w)
      const preferredX = preferred ? Math.max(0, Math.min(Number(preferred.x) || 0, maxX)) : 0
      const xCandidates = this.resultXSearchCandidates(maxX, preferredX)
      if (preferred) {
        const preferredYPx = this.snapPixel(preferred.yPx ?? (Number(preferred.y) || 0) * unit, snapStep)
        const preferredCandidate = { ...component, x: preferred.x, y: Math.round(preferredYPx / unit), yPx: preferredYPx }
        if (!this.hasResultCollision(preferredCandidate, placed, parentPanel)) {
          return { x: preferred.x, y: Math.round(preferredYPx / unit), yPx: preferredYPx }
        }
      }
      const startYPx = preferred ? this.snapPixel(preferred.yPx ?? (Number(preferred.y) || 0) * unit, snapStep) : 0
      const maxPlacedBottom = placed.reduce((bottom, item) => {
        const itemRect = this.resultRect(item, parentPanel)
        return Math.max(bottom, itemRect.yPx + itemRect.heightPx)
      }, 0)
      const maxYPx = Math.max(startYPx, maxPlacedBottom + rect.heightPx + 96)
      const maxDistance = Math.max(startYPx, maxYPx - startYPx)
      for (let distance = 0; distance <= maxDistance; distance += snapStep) {
        const yCandidates = distance === 0
          ? [startYPx]
          : [startYPx - distance, startYPx + distance].filter(yPx => yPx >= 0 && yPx <= maxYPx)
        for (const yPx of yCandidates) {
          for (const x of xCandidates) {
            const candidate = { ...component, x, yPx, y: Math.round(yPx / unit) }
            if (!this.hasResultCollision(candidate, placed, parentPanel)) {
              return { x, y: Math.round(yPx / unit), yPx }
            }
          }
        }
      }
      if (!preferred) {
        for (let yPx = 0; yPx <= maxYPx; yPx += snapStep) {
          for (const x of xCandidates) {
          const candidate = { ...component, x, yPx, y: Math.round(yPx / unit) }
          if (!this.hasResultCollision(candidate, placed, parentPanel)) {
            return { x, y: Math.round(yPx / unit), yPx }
          }
        }
      }
      }
      return { x: 0, y: Math.round((maxYPx + snapStep) / unit), yPx: maxYPx + snapStep }
    },
    resultXSearchCandidates(maxX, preferredX = 0) {
      const max = Math.max(0, Math.floor(Number(maxX) || 0))
      const start = Math.max(0, Math.min(Math.floor(Number(preferredX) || 0), max))
      const candidates = [start]
      for (let distance = 1; distance <= max; distance += 1) {
        const left = start - distance
        const right = start + distance
        if (left >= 0) {
          candidates.push(left)
        }
        if (right <= max) {
          candidates.push(right)
        }
      }
      return candidates
    },
    hasResultCollision(component, components, parentPanel = null) {
      const a = this.resultRect(component, parentPanel)
      return components.some(item => {
        const b = this.resultRect(item, parentPanel)
        return a.x < b.x + b.w && a.x + a.w > b.x && a.yPx < b.yPx + b.heightPx && a.yPx + a.heightPx > b.yPx
      })
    },
    resultRect(component, parentPanel = null) {
      const width = Math.max(1, Math.min(Number(component?.w) || 4, 12))
      const defaultHeight = this.defaultComponentHeight(component)
      return {
        x: Math.max(0, Math.min(Number(component?.x) || 0, 12 - width)),
        y: Math.max(0, Number(component?.y) || 0),
        yPx: this.componentYPx(component, parentPanel),
        w: width,
        h: this.componentRowHeight(component, defaultHeight),
        heightPx: this.componentHeightPx(component, parentPanel)
      }
    },
    reflowComponents(components) {
      return this.compactResultComponents(components)
    },
    createComponent(item) {
      const index = this.components.length
      const isChartType = ['BAR_CHART', 'LINE_CHART', 'PIE_CHART'].includes(item.type)
      const aggregate = item.type === 'METRIC_CARD' ? 'SUM' : 'COUNT'
      const id = `${item.type.toLowerCase()}_${Date.now()}`
      const width = item.type === 'TABLE' ? 12 : item.type === 'PANEL' ? 12 : item.type === 'QUERY_FILTERS' ? 12 : this.isQueryControlType(item.type) ? 3 : item.type === 'BUTTON' ? 2 : item.type === 'ANALYSIS_TABLE' ? 6 : 4
      const height = item.type === 'TABLE' ? 8 : item.type === 'ANALYSIS_TABLE' ? 5 : item.type === 'QUERY_FILTERS' ? 2 : this.isQueryControlType(item.type) ? 2 : item.type === 'DIMENSION_SELECTOR' ? 2 : item.type === 'BUTTON' ? 1 : item.type === 'PANEL' ? 3 : 3
      const y = Math.floor(index / 3) * 3
      const heightPx = this.defaultComponentHeightPx({ type: item.type }) || height * 44
      return {
        id,
        type: item.type,
        title: item.label,
        text: item.type === 'TEXT' || item.type === 'BUTTON' ? item.label : '',
        iconName: item.type === 'METRIC_CARD' ? 'metric' : item.type === 'BUTTON' ? 'search' : item.type === 'PANEL' ? 'dataBoard' : item.type === 'QUERY_FILTERS' ? 'filter' : this.isQueryControlType(item.type) ? this.queryControlIconName(item.type) : undefined,
        filterCode: this.isQueryControlType(item.type) ? '' : undefined,
        showHeader: item.type === 'PANEL' ? true : undefined,
        panelStyle: item.type === 'PANEL' ? 'plain' : undefined,
        panelPurpose: item.type === 'PANEL' ? 'NORMAL' : undefined,
        padding: item.type === 'PANEL' ? 12 : undefined,
        heightMode: item.type === 'PANEL' ? 'AUTO' : undefined,
        buttonType: item.type === 'BUTTON' ? 'primary' : undefined,
        buttonSize: item.type === 'BUTTON' ? 'default' : undefined,
        align: item.type === 'BUTTON' ? 'right' : undefined,
        actionCode: item.type === 'BUTTON' ? 'QUERY' : undefined,
        payload: item.type === 'BUTTON' ? { queryMode: 'DETAIL' } : undefined,
        analysisCode: item.type === 'ANALYSIS_TABLE' ? `analysis_${this.shortComponentCode({ id })}` : undefined,
        dimensionSelectorId: item.type === 'ANALYSIS_TABLE' ? this.dimensionSelectorFilters[0]?.filterCode || '' : undefined,
        analysisCodes: item.type === 'DIMENSION_SELECTOR' ? [] : undefined,
        selectedDimensionCodes: item.type === 'DIMENSION_SELECTOR' ? [] : undefined,
        defaultDimensionField: '',
        defaultDimensionCode: '',
        defaultSort: item.type === 'ANALYSIS_TABLE' ? { sortCode: 'dimension_value', order: 'ASC' } : undefined,
        defaultSorts: item.type === 'ANALYSIS_TABLE' ? [{
          uid: `analysis_sort_${Date.now()}_0`,
          sortCode: 'dimension_value',
          sortOrder: 'ASC',
          sortType: 'DIMENSION'
        }] : undefined,
        showTotal: item.type === 'ANALYSIS_TABLE' ? true : undefined,
        style: item.type === 'DIMENSION_SELECTOR' ? 'BUTTON' : undefined,
        fieldName: '',
        dimensionField: '',
        metricFields: [],
        metrics: isChartType || item.type === 'ANALYSIS_TABLE' ? [{
          uid: `chart_item_${Date.now()}_0`,
          fieldName: '',
          aggregate,
          label: ''
        }] : undefined,
        dimensionFields: [],
        dimensionAliases: {},
        dimensionFormatPattern: 'RAW',
        fields: [],
        columns: [],
        pageSize: item.type === 'TABLE' ? 20 : item.type === 'ANALYSIS_TABLE' ? 10 : undefined,
        aggregate,
        marginTop: 0,
        marginBottom: 0,
        x: item.type === 'BUTTON' ? 10 : (index % 3) * 4,
        y,
        yPx: y * 44,
        w: width,
        h: height,
        heightPx
      }
    },
    panelChildren(component) {
      return Array.isArray(component?.children) ? component.children : []
    },
    flatComponents(components = this.components) {
      return (components || []).flatMap(component => [
        component,
        ...this.flatComponents(component?.children || [])
      ])
    },
    findComponentById(id, components = this.components) {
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
    findParentPanel(id, components = this.components) {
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
    removeSectionPanel(section) {
      if (section === 'filter') {
        this.filterPanelVisible = false
      } else if (section === 'result') {
        this.resultPanelVisible = false
      }
      ElMessage.success('已删除背景区域，内部组件配置已保留')
    },
    removeComponentById(id, components = this.components) {
      const index = (components || []).findIndex(component => component.id === id)
      if (index >= 0) {
        components.splice(index, 1)
        return true
      }
      return (components || []).some(component => this.removeComponentById(id, component.children || []))
    },
    removePanelKeepChildren(panel) {
      if (!panel || panel.type !== 'PANEL') {
        return false
      }
      const parentPanel = this.findParentPanel(panel.id)
      const siblings = parentPanel ? (parentPanel.children || []) : this.components
      const panelIndex = siblings.findIndex(component => component.id === panel.id)
      if (panelIndex < 0) {
        return false
      }
      const panelX = Number(panel.x) || 0
      const panelY = Number(panel.y) || 0
      const children = this.panelChildren(panel).map(child => {
        const width = Math.max(1, Math.min(Number(child.w) || 4, 12))
        const next = {
          ...child,
          x: Math.max(0, Math.min(panelX + (Number(child.x) || 0), 12 - width)),
          y: Math.max(0, panelY + (Number(child.y) || 0)),
          yPx: this.snapPixel(this.componentYPx(panel, parentPanel) + this.componentYPx(child, panel), this.layoutSnapStep(parentPanel)),
          heightPx: this.componentHeightPx(child, panel)
        }
        this.syncLegacyRowFields(next, parentPanel)
        return next
      })
      siblings.splice(panelIndex, 1, ...children)
      const compacted = this.compactResultComponents(siblings, children[0]?.id || '')
      siblings.splice(0, siblings.length, ...compacted)
      if (parentPanel) {
        this.syncPanelHeightChange(parentPanel)
      } else {
        this.components = compacted
      }
      if (children.length) {
        this.selectedId = children[0].id
      } else if (this.selectedId === panel.id) {
        this.selectedId = ''
      }
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
      return true
    },
    syncPanelHeightChange(panel, options = {}) {
      if (!panel || panel.type !== 'PANEL') {
        return
      }
      panel.panelPurpose = this.normalizePanelPurpose(panel)
      if (panel.panelPurpose === 'QUERY_FORM') {
        panel.children = this.normalizeQueryFormPanelChildren(panel.children || [])
      }
      if (panel.heightMode !== 'FIXED') {
        panel.h = this.panelAutoHeight(panel)
        panel.heightPx = this.panelAutoHeightPx(panel)
      }
      this.syncLegacyRowFields(panel, this.findParentPanel(panel.id))
      if (options.compact === false) {
        this.components = [...this.components]
        return
      }
      this.components = this.compactResultComponents(this.components, panel.id)
    },
    migrateToPanelButtonLayout() {
      const panels = this.flatComponents(this.components).filter(component => component.type === 'PANEL')
      const hasPanel = panels.length > 0
      const hasQueryButton = this.flatComponents(this.components).some(component => component.type === 'BUTTON' && component.actionCode === 'QUERY')
      if (hasPanel && hasQueryButton) {
        this.queryPanelConfig = {
          ...this.normalizeQueryPanelConfig(this.queryPanelConfig),
          showDefaultQueryButton: false
        }
        ElMessage.success('已关闭默认查询按钮，现有面板和查询按钮保持不变')
        return
      }
      const offset = 2
      const created = []
      let targetPanel = panels[0]
      if (!targetPanel) {
        this.components.forEach(component => {
          component.yPx = this.componentYPx(component) + offset * 44
          component.y = Math.max(0, Number(component.y) || 0) + offset
          this.syncLegacyRowFields(component)
        })
        targetPanel = {
          ...this.createComponent({ type: 'PANEL', label: '查询操作面板' }),
          id: `panel_${Date.now()}`,
          title: '查询操作面板',
          panelPurpose: 'QUERY_FORM',
          x: 0,
          y: 0,
          yPx: 0,
          w: 12,
          h: 2,
          heightPx: 88,
          marginBottom: 8,
          children: []
        }
        created.push(targetPanel)
      }
      if (!hasQueryButton) {
        targetPanel.children = Array.isArray(targetPanel.children) ? targetPanel.children : []
        targetPanel.children.push({
          ...this.createComponent({ type: 'BUTTON', label: '查询' }),
          id: `button_${Date.now()}`,
          title: '查询',
          text: '查询',
          x: 10,
          y: 0,
          w: 2,
          h: 1,
          actionCode: 'QUERY',
          payload: { queryMode: 'DETAIL' }
        })
      }
      this.components = this.compactResultComponents([...created, ...this.components])
      this.queryPanelConfig = {
        ...this.normalizeQueryPanelConfig(this.queryPanelConfig),
        showDefaultQueryButton: false
      }
      this.selectedId = targetPanel.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
      ElMessage.success('已生成面板和查询按钮，请预览确认后保存')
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
    componentMinRowHeight(component) {
      if (!component) {
        return 1
      }
      if (this.findParentPanel(component.id)) {
        if (component.type === 'BUTTON') {
          return 1
        }
        if (this.isQueryControlComponent(component)) {
          return 1
        }
        if (component.type === 'TABLE' || component.type === 'ANALYSIS_TABLE') {
          return 2
        }
        return 1
      }
      if (component.type === 'TABLE') {
        return 4
      }
      if (component.type === 'ANALYSIS_TABLE') {
        return 3
      }
      if (this.isQueryControlComponent(component)) {
        return 2
      }
      return 1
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
    componentStyle(component) {
      const heightPx = this.componentHeightPx(component)
      const marginTop = this.safeComponentMargin(component.marginTop)
      const marginBottom = this.safeComponentMargin(component.marginBottom)
      const width = Math.max(1, Math.min(Number(component.w) || 4, 12))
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
    previewComponentStyle(component) {
      const width = Math.max(1, Math.min(Number(component.w) || 4, 12))
      const x = Math.max(0, Math.min(Number(component.x) || 0, 12 - width))
      const heightPx = this.componentHeightPx(component)
      const yPx = this.componentYPx(component)
      const marginTop = this.safeComponentMargin(component.marginTop)
      const marginBottom = this.safeComponentMargin(component.marginBottom)
      const height = Math.max(24, heightPx - marginTop - marginBottom)
      return {
        gridColumn: `${x + 1} / span ${width}`,
        gridRow: `${yPx + 1} / span ${heightPx}`,
        height: `${height}px`,
        marginTop: `${marginTop}px`,
        marginBottom: `${marginBottom}px`
      }
    },
    componentRowHeight(component, fallback = 3) {
      if (component?.type === 'PANEL' && component.heightMode !== 'FIXED') {
        return this.panelAutoHeight(component)
      }
      return Math.max(this.componentMinRowHeight(component), Number(component?.h) || fallback)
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
      const gridGap = 0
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
      const componentBodyPadding = 20
      const workspaceMargin = 0
      const borderAllowance = 4
      return componentHeadHeight + componentBodyPadding + workspaceMargin + borderAllowance
    },
    componentTableMaxHeight(component, options = {}) {
      const parentPanel = this.findParentPanel(component?.id)
      const inPanel = Boolean(parentPanel)
      const componentHeight = this.componentHeightPx(component, parentPanel)
      const isAnalysisTable = component?.type === 'ANALYSIS_TABLE'
      const reserved = inPanel && options.preview ? (isAnalysisTable ? 132 : 190) : options.preview ? 118 : 54
      const margin = this.safeComponentMargin(component?.marginTop) + this.safeComponentMargin(component?.marginBottom)
      const minHeight = inPanel ? (options.preview ? (isAnalysisTable ? 80 : 56) : 56) : (options.preview ? 96 : 96)
      return Math.max(minHeight, componentHeight - reserved - margin)
    },
    componentTableHeight(component, options = {}) {
      return this.componentTableMaxHeight(component, options)
    },
    componentTableScrollStyle(component, options = {}) {
      const height = this.componentTableHeight(component, options)
      return {
        height: `${height}px`,
        minHeight: `${height}px`
      }
    },
    chartCanvasStyle(component, options = {}) {
      const parentPanel = this.findParentPanel(component?.id)
      const componentHeight = this.componentHeightPx(component, parentPanel)
      const reserved = options.design ? 64 : 24
      const margin = this.safeComponentMargin(component?.marginTop) + this.safeComponentMargin(component?.marginBottom)
      const base = componentHeight - reserved - margin
      const minHeight = Math.max(options.design ? 72 : 120, base)
      return {
        minHeight: `${minHeight}px`,
        height: `${minHeight}px`
      }
    },
    selectComponent(id) {
      this.selectedId = id
      this.selectedFilterUid = ''
      this.selectedColumnKey = ''
      const component = this.findComponentById(id)
      if (this.isChart(component)) {
        component.metrics = this.normalizeChartMetricItems(component)
        if (component.type === 'PIE_CHART') {
          component.dimensionFields = this.normalizeChartDimensionFields(component).slice(0, 1)
          component.metrics = component.metrics.slice(0, 1)
        }
        this.syncChartMetricConfig(component)
      } else if (component?.type === 'METRIC_CARD') {
        this.syncMetricCardConfig(component)
      }
    },
    selectFilter(filter) {
      this.selectedFilterUid = filter.uid
      this.selectedId = ''
      this.selectedColumnKey = ''
      this.tableFieldKeyword = ''
    },
    removeComponent(id) {
      const component = this.findComponentById(id)
      if (component?.type === 'PANEL') {
        this.removePanelKeepChildren(component)
        return
      }
      const parentPanel = this.findParentPanel(id)
      this.removeComponentById(id)
      if (parentPanel) {
        parentPanel.children = this.isQueryFormPanel(parentPanel)
          ? this.normalizeQueryFormPanelChildren(parentPanel.children || [])
          : this.resolveManualResultMove(parentPanel.children || [])
        this.syncPanelHeightChange(parentPanel)
      } else {
        this.components = this.compactResultComponents(this.components)
      }
      if (this.selectedId === id) {
        this.selectedId = ''
        this.selectedColumnKey = ''
      }
    },
    catalogByType(type) {
      return this.componentCatalog.find(item => item.type === type)
    },
    componentName(type) {
      return this.catalogByType(type)?.label || type || '组件'
    },
    iconComponentByName(iconName) {
      const found = this.iconLibraryGroups
        .flatMap(group => group.icons)
        .find(icon => icon.name === iconName || icon.component === iconName)
      return found?.component || iconName || ''
    },
    componentIcon(component) {
      return this.iconComponentByName(component?.iconName) || this.catalogByType(component?.type)?.icon || 'DataAnalysis'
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
        aliases[fieldName] = source[fieldName] || this.resolveFieldLabel(fieldName)
        return aliases
      }, {})
    },
    chartDimensionAlias(component, fieldName) {
      const aliases = this.normalizeChartDimensionAliases(component)
      return aliases[fieldName] || this.resolveFieldLabel(fieldName)
    },
    setChartDimensionAlias(component, fieldName, value) {
      if (!component || !fieldName) {
        return
      }
      component.dimensionAliases = {
        ...(component.dimensionAliases || {}),
        [fieldName]: value
      }
    },
    syncChartDimensionConfig(component) {
      if (!component) {
        return
      }
      component.dimensionFields = this.normalizeChartDimensionFields(component)
      if (component.type === 'PIE_CHART') {
        component.dimensionFields = component.dimensionFields.slice(0, 1)
      }
      component.dimensionAliases = this.normalizeChartDimensionAliases(component)
      component.dimensionField = component.dimensionFields[0] || ''
    },
    normalizeChartMetricFields(component) {
      return Array.from(new Set(this.normalizeChartMetricItems(component).map(metric => metric.fieldName).filter(Boolean)))
    },
    normalizeChartMetricItems(component) {
      const rawMetrics = Array.isArray(component?.metrics) ? component.metrics : []
      const fallbackAggregate = component?.aggregate || 'SUM'
      const metrics = rawMetrics.length
        ? rawMetrics.map((metric, index) => ({
          uid: metric.uid || `chart_item_${Date.now()}_${index}`,
          fieldName: metric.fieldName || '',
          aggregate: metric.aggregate || fallbackAggregate,
          label: metric.label || metric.metricLabel || (metric.fieldName ? this.resolveFieldLabel(metric.fieldName) : '')
        }))
        : this.normalizeChartMetricGroups(component).flatMap(group => (group.metrics || []).map((metric, index) => ({
          uid: metric.uid || `chart_item_${Date.now()}_${index}`,
          fieldName: metric.fieldName || '',
          aggregate: metric.aggregate || group.aggregate || fallbackAggregate,
          label: metric.label || metric.metricLabel || (metric.fieldName ? this.resolveFieldLabel(metric.fieldName) : '')
        })))
      return metrics.length ? metrics : [{
        uid: `chart_item_${Date.now()}_0`,
        fieldName: '',
        aggregate: fallbackAggregate,
        label: ''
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
              uid: metric.uid || `metric_item_${Date.now()}_${index}_${metricIndex}`,
              fieldName: metric.fieldName || '',
              aggregate: metric.aggregate || fallbackAggregate
            }))
            : (Array.isArray(group.fields) ? group.fields : []).map((fieldName, metricIndex) => ({
              uid: `metric_item_${Date.now()}_${index}_${metricIndex}`,
              fieldName,
              aggregate: fallbackAggregate
            }))
          return {
            uid: group.uid || `metric_group_${Date.now()}_${index}`,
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
        uid: `metric_group_${Date.now()}_0`,
        name: '默认指标组',
        fields,
        metrics: fields.length
          ? fields.map((fieldName, index) => ({
            uid: `metric_item_${Date.now()}_0_${index}`,
            fieldName,
            aggregate: fallbackAggregate
          }))
          : [{
            uid: `metric_item_${Date.now()}_0_0`,
            fieldName: '',
            aggregate: fallbackAggregate
          }],
        aggregate: fallbackAggregate
      }]
    },
    addChartMetricItem(component) {
      if (component?.type === 'PIE_CHART' && this.normalizeChartMetricItems(component).some(metric => metric.fieldName)) {
        return
      }
      component.metrics = Array.isArray(component.metrics) ? component.metrics : this.normalizeChartMetricItems(component)
      component.metrics.push({
        uid: `chart_item_${Date.now()}_${component.metrics.length}`,
        fieldName: '',
        aggregate: component.aggregate || 'SUM',
        label: ''
      })
      this.syncChartMetricConfig(component)
    },
    removeChartMetricItem(component, index) {
      component.metrics = Array.isArray(component.metrics) ? component.metrics : []
      component.metrics.splice(index, 1)
      if (!component.metrics.length) {
        this.addChartMetricItem(component)
      }
      this.syncChartMetricConfig(component)
    },
    syncChartMetricConfig(component) {
      if (!component) {
        return
      }
      component.metrics = this.normalizeChartMetricItems(component)
      if (component.type === 'PIE_CHART') {
        component.dimensionFields = this.normalizeChartDimensionFields(component).slice(0, 1)
        component.metrics = component.metrics.slice(0, 1)
      }
      component.dimensionAliases = this.normalizeChartDimensionAliases(component)
      delete component.metricGroups
      component.metrics.forEach(metric => {
        if (metric.fieldName && !metric.label) {
          metric.label = this.resolveFieldLabel(metric.fieldName)
        }
      })
      component.metricFields = Array.from(new Set(component.metrics.map(metric => metric.fieldName).filter(Boolean)))
      component.fieldName = component.metricFields[0] || ''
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
    chartDimensionCodes(component) {
      const selector = this.dimensionSelectorFilters[0]
      const codes = selector ? this.dimensionSelectorItems(selector).map(dimension => dimension.dimensionCode).filter(Boolean) : []
      return component?.type === 'PIE_CHART' ? codes.slice(0, 1) : codes
    },
    chartMetricCodes(component) {
      return this.chartMetricItems(component)
        .filter(metric => metric.fieldName)
        .map((metric, metricIndex) => this.chartMetricCode(component, metric.fieldName, metricIndex))
    },
    chartMetricCode(component, fieldName, fieldIndex) {
      return `cm_${this.shortComponentCode(component)}_${fieldIndex}`
    },
    normalizeMetricCardItem(component) {
      const rawMetrics = Array.isArray(component?.metrics) ? component.metrics : []
      const fallbackAggregate = component?.aggregate || 'SUM'
      const firstMetric = rawMetrics.find(metric => metric?.fieldName) || rawMetrics[0] || {}
      const fieldName = firstMetric.fieldName || component?.fieldName || ''
      return {
        fieldName,
        aggregate: firstMetric.aggregate || component?.aggregate || fallbackAggregate,
        label: component?.label || firstMetric.label || firstMetric.metricLabel || (fieldName ? this.resolveFieldLabel(fieldName) : '')
      }
    },
    metricCardCode(component) {
      return component?.metricCode || `mm_${this.shortComponentCode(component)}_0`
    },
    metricCardIcon(component) {
      return this.componentIcon(component)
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
    queryControlComponentType(type) {
      const types = {
        QUERY_CONDITION: 'INPUT',
        QUERY_INPUT: 'INPUT',
        QUERY_SELECT: 'SELECT',
        QUERY_TREE_SELECT: 'TREE_SELECT',
        QUERY_DATE: 'DATE',
        QUERY_DATE_RANGE: 'DATE_RANGE'
      }
      return types[type] || 'INPUT'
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
    queryControlParamKey(component) {
      const filter = this.queryControlFilter(component)
      return filter ? (filter.filterCode || filter.fieldName) : ''
    },
    queryControlBoundText(component) {
      const filter = this.queryControlFilter(component)
      return filter ? (filter.filterLabel || this.resolveFieldLabel(filter.fieldName)) : '未绑定字段'
    },
    queryControlPreviewIcon(component) {
      const filter = this.queryControlFilter(component)
      const type = filter?.componentType || this.queryControlComponentType(component?.type)
      const iconMap = {
        SELECT: 'Search',
        TREE_SELECT: 'Share',
        DATE: 'Calendar',
        DATE_RANGE: 'Calendar'
      }
      return iconMap[type] || 'Edit'
    },
    queryControlPreviewPlaceholder(component) {
      const filter = this.queryControlFilter(component)
      const type = filter?.componentType || this.queryControlComponentType(component?.type)
      const placeholderMap = {
        INPUT: '输入框',
        SELECT: '下拉框',
        TREE_SELECT: '树形选择',
        DATE: '日期',
        DATE_RANGE: '日期范围'
      }
      return placeholderMap[type] || this.queryControlBoundText(component)
    },
    bindQueryControlFilter(component, catalog = {}) {
      if (!this.isQueryControlComponent(component)) {
        return
      }
      const sourceFilter = this.filters.find(filter =>
        (catalog.sourceFilterUid && filter.uid === catalog.sourceFilterUid) ||
        (catalog.sourceFilterCode && (filter.filterCode || filter.fieldName) === catalog.sourceFilterCode)
      )
      if (sourceFilter) {
        component.filterCode = sourceFilter.filterCode || sourceFilter.fieldName
        component.title = sourceFilter.filterLabel || this.resolveFieldLabel(sourceFilter.fieldName) || catalog.label || this.queryControlName(component.type)
        const minWidth = 3
        component.w = Math.max(minWidth, Math.min(Number(sourceFilter.w) || Number(component.w) || 3, 12))
        component.h = Math.max(1, Number(component.h) || 2)
        return
      }
      const field = this.filterFields[0] || {}
      const base = catalog.label || this.queryControlName(component.type)
      const code = `${component.type.toLowerCase()}_${Date.now()}`
      const componentType = this.queryControlComponentType(component.type)
      const filter = {
        uid: `filter_${Date.now()}_${this.filters.length}`,
        filterCode: field.fieldName || code,
        filterLabel: field.fieldLabel || base,
        fieldName: field.fieldName || '',
        operatorCode: componentType === 'DATE_RANGE' ? 'BETWEEN' : 'EQ',
        componentType,
        requiredFlag: 0,
        defaultValue: '',
        optionsConfig: '{}',
        w: Number(component.w) || 3,
        sortNo: this.filters.length
      }
      if (filter.componentType === 'SELECT' || filter.componentType === 'TREE_SELECT') {
        filter.optionText = ''
        filter.optionSource = 'STATIC'
        filter.multiple = false
        filter.cascadeEnabled = false
        filter.cascadeField = ''
        filter.parentFilterCode = ''
        filter.optionPageEnabled = false
        filter.optionPageSize = 50
      }
      component.filterCode = filter.filterCode
      component.title = filter.filterLabel
      this.filters.push(filter)
    },
    setQueryControlField(component, fieldName) {
      const filter = this.queryControlFilter(component)
      const field = this.fields.find(item => item.fieldName === fieldName)
      if (!filter) {
        return
      }
      filter.fieldName = fieldName || ''
      filter.filterCode = fieldName || filter.filterCode
      filter.filterLabel = field?.fieldLabel || fieldName || filter.filterLabel
      component.filterCode = filter.filterCode
      component.title = filter.filterLabel
    },
    setQueryControlLabel(component, value) {
      const filter = this.queryControlFilter(component)
      if (!filter) {
        return
      }
      filter.filterLabel = value
      component.title = value || this.queryControlName(component.type)
    },
    setQueryControlDefaultValue(component, value) {
      const filter = this.queryControlFilter(component)
      if (!filter) {
        return
      }
      filter.defaultValue = value || ''
    },
    setQueryControlDateRangeDefaultPart(component, part, value) {
      const filter = this.queryControlFilter(component)
      if (!filter) {
        return
      }
      this.setDateRangeDefaultPart(filter, part, value)
    },
    setQueryControlMultiple(component, value) {
      const filter = this.queryControlFilter(component)
      if (!filter || !this.isOptionFilter(filter)) {
        return
      }
      filter.multiple = value === true
      this.onFilterMultipleChange(filter)
    },
    setQueryControlCascade(component, value) {
      const filter = this.queryControlFilter(component)
      if (!filter) {
        return
      }
      this.onFilterCascadeChange(filter, value)
    },
    setQueryControlCascadeParent(component, value) {
      const filter = this.queryControlFilter(component)
      if (!filter) {
        return
      }
      filter.parentFilterCode = value || ''
      this.syncFilterOptionConfig(filter)
    },
    setQueryControlCascadeField(component, value) {
      const filter = this.queryControlFilter(component)
      if (!filter) {
        return
      }
      filter.cascadeField = value || ''
      this.syncFilterOptionConfig(filter)
    },
    queryControlMinWidth(component) {
      return 3
    },
    setQueryControlComponentType(component, componentType) {
      const filter = this.queryControlFilter(component)
      if (!filter) {
        return
      }
      filter.componentType = componentType || 'INPUT'
      this.onFilterComponentChange(filter)
      component.iconName = this.queryControlIconName(component.type)
      const parentPanel = this.findParentPanel(component.id)
      component.h = this.isQueryFormPanel(parentPanel) ? 1 : Math.max(1, Number(component.h) || 2)
      component.w = Math.max(3, Math.min(Number(component.w) || 3, 12))
      this.onComponentSizeChange(component)
    },
    syncQueryControlFiltersToLayout() {
      this.flatComponents(this.components)
        .filter(component => this.isQueryControlComponent(component))
        .forEach(component => {
          const filter = this.queryControlFilter(component)
          if (!filter) {
            return
          }
          const parentPanel = this.findParentPanel(component.id)
          component.w = Math.max(3, Math.min(Number(component.w) || Number(filter.w) || 3, 12))
          component.h = this.isQueryFormPanel(parentPanel) ? 1 : Math.max(1, Number(component.h) || 2)
          filter.w = Math.max(3, Math.min(Number(component.w) || Number(filter.w) || 3, 12))
          filter.filterLabel = component.title || filter.filterLabel || this.queryControlName(component.type)
          if (component.type !== 'QUERY_CONDITION') {
            filter.componentType = this.queryControlComponentType(component.type)
          }
          if (filter.componentType === 'DATE_RANGE') {
            filter.operatorCode = 'BETWEEN'
          }
        })
    },
    syncMetricCardConfig(component) {
      if (!component) {
        return
      }
      const metric = this.normalizeMetricCardItem(component)
      component.fieldName = metric.fieldName
      component.aggregate = metric.aggregate || 'SUM'
      component.label = metric.label
      component.metricCode = this.metricCardCode(component)
      component.iconName = component.iconName || 'metric'
      delete component.metrics
      delete component.metricCodes
      delete component.metricGroups
      delete component.metricFields
      delete component.metricCardChartType
      delete component.chartType
      delete component.dimensionField
      delete component.dimensionFields
      delete component.dimensionCode
      delete component.dimensionCodes
      delete component.dimensionFormatPattern
    },
    syncButtonTitle(component) {
      if (!component || component.type !== 'BUTTON') {
        return
      }
      component.title = component.text || '按钮'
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
      const metrics = this.panelGridMetrics(panel)
      return {
        padding: `${this.safePanelPadding(panel?.padding)}px`,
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
    isQueryControlInQueryFormPanel(component) {
      return this.isQueryControlComponent(component) && this.isQueryFormPanel(this.findParentPanel(component?.id))
    },
    buttonAlign(value) {
      const alignMap = {
        left: 'flex-start',
        center: 'center',
        right: 'flex-end'
      }
      return alignMap[value] || alignMap.right
    },
    handleDesignerButtonAction(component) {
      const action = component?.actionCode || 'QUERY'
      const names = {
        QUERY: '查询',
        RESET: '重置'
      }
      ElMessage.info(`预览画布中将执行“${names[action] || '未知'}”动作`)
    },
    async handlePreviewButtonAction(component) {
      const action = component?.actionCode || 'QUERY'
      if (action === 'QUERY') {
        await this.runPreviewWithParams()
        return
      }
      if (action === 'RESET') {
        this.resetPreviewParams()
        return
      }
      ElMessage.warning('未支持的按钮动作')
    },
    resetPreviewParams() {
      this.previewParams = {}
      this.initPreviewParams()
      ElMessage.success('查询条件已重置')
    },
    metricCardPreviewText(component) {
      const metric = this.normalizeMetricCardItem(component)
      return metric.label || (metric.fieldName ? this.resolveFieldLabel(metric.fieldName) : '拖入或选择指标字段')
    },
    fieldLabel(field) {
      return `${field.fieldLabel || field.fieldName}（${field.fieldName}）`
    },
    displayFieldTitle(field) {
      return field?.fieldLabel || field?.fieldName || ''
    },
    columnDisplayTitle(column) {
      return column?.columnLabel || this.resolveFieldLabel(column?.fieldName) || column?.fieldName || ''
    },
    shouldShowFieldCode(label, fieldName) {
      if (!fieldName) {
        return false
      }
      const normalizedLabel = String(label || '').trim().toLowerCase()
      const normalizedField = String(fieldName || '').trim().toLowerCase()
      return normalizedLabel && normalizedLabel !== normalizedField && !normalizedLabel.includes(normalizedField)
    },
    normalizeFilters(filters, filterLayout = []) {
      const layoutByCode = new Map(filterLayout.map(item => [item.filterCode || item.fieldName, item]))
      return filters.map((filter, index) => ({
        uid: filter.id || `filter_${index}_${Date.now()}`,
        filterCode: filter.filterCode || filter.fieldName,
        filterLabel: filter.filterLabel || this.resolveFieldLabel(filter.fieldName || filter.filterCode),
        fieldName: filter.fieldName || filter.filterCode,
        operatorCode: filter.operatorCode || 'EQ',
        componentType: filter.componentType || 'INPUT',
        requiredFlag: filter.requiredFlag || 0,
        defaultValue: filter.defaultValue || '',
        optionsConfig: filter.optionsConfig || '{}',
        ...this.normalizeFilterOptionState(filter.optionsConfig),
        w: layoutByCode.get(filter.filterCode || filter.fieldName)?.w || 3,
        sortNo: filter.sortNo ?? index
      }))
    },
    addFilter() {
      const filter = {
        uid: `filter_${Date.now()}`,
        filterCode: '',
        filterLabel: '',
        fieldName: '',
        operatorCode: 'EQ',
        componentType: 'INPUT',
        requiredFlag: 0,
        defaultValue: '',
        optionsConfig: '{}',
        optionText: '',
        optionSource: 'STATIC',
        dimId: null,
        parentFilterCode: '',
        cascadeEnabled: false,
        cascadeField: '',
        multiple: false,
        optionPageEnabled: false,
        optionPageSize: 50,
        w: 3,
        sortNo: this.filters.length
      }
      this.filters.push(filter)
      this.selectedFilterUid = filter.uid
      this.selectedId = ''
    },
    addDimensionSelectorFilter() {
      const filter = {
        uid: `filter_dimension_${Date.now()}`,
        filterCode: `dimension_${this.filters.length + 1}`,
        filterLabel: '维度选择',
        fieldName: '',
        operatorCode: 'EQ',
        componentType: 'DIMENSION_SELECTOR',
        requiredFlag: 0,
        defaultValue: '',
        optionsConfig: '{}',
        optionText: '',
        optionSource: 'STATIC',
        dimId: null,
        parentFilterCode: '',
        cascadeEnabled: false,
        cascadeField: '',
        dimensionFields: [],
        dimensionAliases: {},
        dimensionFormats: {},
        w: 6,
        sortNo: this.filters.length
      }
      this.syncDimensionSelectorConfig(filter)
      this.filters.push(filter)
      this.selectedFilterUid = filter.uid
      this.selectedId = ''
    },
    removeFilter(index) {
      const removed = this.filters[index]
      this.filters.splice(index, 1)
      this.filters = this.renumberFilters(this.filters)
      if (removed?.uid === this.selectedFilterUid) {
        this.selectedFilterUid = ''
      }
    },
    removeSelectedFilter() {
      const index = this.filters.findIndex(item => item.uid === this.selectedFilterUid)
      if (index >= 0) {
        this.removeFilter(index)
      }
    },
    syncFilterField(filter) {
      if (this.isDimensionSelectorFilter(filter)) {
        this.syncDimensionSelectorConfig(filter)
        return
      }
      filter.filterCode = filter.fieldName
      if (!filter.filterLabel) {
        filter.filterLabel = this.resolveFieldLabel(filter.fieldName)
      }
      const field = this.fields.find(item => item.fieldName === filter.fieldName)
      if (field && /date|time/i.test(`${field.fieldName || ''} ${field.jdbcType || ''} ${field.javaType || ''}`)) {
        filter.componentType = 'DATE'
      }
    },
    createFilterFromField(field) {
      const filter = {
        uid: `filter_${Date.now()}`,
        filterCode: field.fieldName,
        filterLabel: field.fieldLabel || field.fieldName,
        fieldName: field.fieldName,
        operatorCode: 'EQ',
        componentType: 'INPUT',
        requiredFlag: 0,
        defaultValue: '',
        optionsConfig: '{}',
        optionText: '',
        optionSource: 'STATIC',
        dimId: null,
        parentFilterCode: '',
        w: 3,
        sortNo: this.filters.length
      }
      if (/date|time/i.test(`${field.fieldName || ''} ${field.jdbcType || ''} ${field.javaType || ''}`)) {
        filter.componentType = 'DATE_RANGE'
        filter.operatorCode = 'BETWEEN'
        filter.w = 6
      }
      return filter
    },
    onFilterComponentChange(filter) {
      if (!filter) {
        return
      }
      if (!this.isDateFilter(filter)) {
        filter.defaultValue = ''
      } else if (filter.componentType === 'DATE_RANGE') {
        const config = this.parseDateRangeDefault(filter.defaultValue)
        filter.defaultValue = this.stringifyDateRangeDefault(config)
      } else if (filter.defaultValue && !this.relativeDateOptions.some(option => option.value === filter.defaultValue)) {
        filter.defaultValue = ''
      }
      if (this.isDimensionSelectorFilter(filter)) {
        filter.operatorCode = 'EQ'
        filter.fieldName = ''
        filter.requiredFlag = 0
        filter.w = Math.max(Number(filter.w) || 6, 6)
        this.syncDimensionSelectorConfig(filter)
        return
      }
      if (!this.isOptionFilter(filter)) {
        filter.optionSource = 'STATIC'
        filter.dimId = null
        filter.parentFilterCode = ''
        filter.cascadeEnabled = false
        filter.cascadeField = ''
        filter.optionText = ''
        filter.optionsConfig = '{}'
        filter.optionPageEnabled = false
        filter.optionPageSize = 50
        return
      }
      filter.optionSource = filter.componentType === 'TREE_SELECT' ? 'DIM' : (filter.optionSource || 'DIM')
      filter.multiple = this.isMultipleFilter(filter)
      if (filter.componentType !== 'SELECT') {
        filter.optionPageEnabled = false
      }
      filter.optionPageSize = this.normalizeOptionPageSize(filter.optionPageSize)
      if (filter.componentType === 'TREE_SELECT') {
        filter.parentFilterCode = ''
        filter.cascadeEnabled = false
        filter.cascadeField = ''
        filter.optionText = ''
      }
      if (filter.multiple) {
        filter.operatorCode = 'IN'
      }
      this.syncFilterOptionConfig(filter)
      if (filter.optionSource === 'DIM') {
        this.ensureDimDefines()
      }
    },
    isOptionFilter(filter) {
      return ['SELECT', 'TREE_SELECT'].includes(filter?.componentType)
    },
    isDateFilter(filter) {
      return ['DATE', 'DATE_RANGE'].includes(filter?.componentType)
    },
    parseDateRangeDefault(value) {
      if (!value) {
        return { start: '', end: '' }
      }
      if (typeof value === 'object' && !Array.isArray(value)) {
        return {
          start: value.start || '',
          end: value.end || ''
        }
      }
      try {
        const parsed = JSON.parse(value)
        return {
          start: parsed?.start || '',
          end: parsed?.end || ''
        }
      } catch (e) {
        const parts = String(value).split(',').map(item => item.trim())
        return {
          start: parts[0] || '',
          end: parts[1] || ''
        }
      }
    },
    stringifyDateRangeDefault(value) {
      const start = value?.start || ''
      const end = value?.end || ''
      return start || end ? JSON.stringify({ start, end }) : ''
    },
    dateRangeDefaultPart(filter, part) {
      return this.parseDateRangeDefault(filter?.defaultValue)[part] || ''
    },
    setDateRangeDefaultPart(filter, part, value) {
      if (!filter) {
        return
      }
      const current = this.parseDateRangeDefault(filter.defaultValue)
      current[part] = value || ''
      filter.defaultValue = this.stringifyDateRangeDefault(current)
    },
    isDimensionSelectorFilter(filter) {
      return filter?.componentType === 'DIMENSION_SELECTOR'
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
      return this.dimensionSelectorItems(filter).length > 4 ? 'SELECT' : 'BUTTON'
    },
    setDimensionSelectorDisplayStyle(filter, value) {
      if (!filter) {
        return
      }
      filter.displayStyle = this.normalizeDimensionSelectorDisplayStyle(value, 'BUTTON')
      this.syncDimensionSelectorConfig(filter)
    },
    dimensionSelectorComponentStyle(component) {
      return this.normalizeDimensionSelectorDisplayStyle(component?.style, 'BUTTON')
    },
    normalizeDimensionSelectorConfig(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const fields = Array.isArray(filter?.dimensionFields) && filter.dimensionFields.length
        ? filter.dimensionFields
        : (Array.isArray(config.dimensionFields) ? config.dimensionFields : [])
      const aliases = filter?.dimensionAliases && typeof filter.dimensionAliases === 'object'
        ? filter.dimensionAliases
        : (config.dimensionAliases && typeof config.dimensionAliases === 'object' ? config.dimensionAliases : {})
      const formats = filter?.dimensionFormats && typeof filter.dimensionFormats === 'object'
        ? filter.dimensionFormats
        : (config.dimensionFormats && typeof config.dimensionFormats === 'object' ? config.dimensionFormats : {})
      const displayStyle = this.normalizeDimensionSelectorDisplayStyle(filter?.displayStyle || config.displayStyle, '')
      const defaultDimensionCodes = Array.isArray(filter?.defaultDimensionCodes)
        ? filter.defaultDimensionCodes
        : (Array.isArray(config.defaultDimensionCodes) ? config.defaultDimensionCodes : [])
      return {
        dimensionFields: Array.from(new Set(fields.filter(Boolean))),
        dimensionAliases: aliases,
        dimensionFormats: formats,
        displayStyle,
        defaultDimensionCodes: Array.from(new Set(defaultDimensionCodes.filter(Boolean)))
      }
    },
    syncDimensionSelectorConfig(filter) {
      if (!filter) {
        return
      }
      const normalized = this.normalizeDimensionSelectorConfig(filter)
      filter.dimensionFields = normalized.dimensionFields
      filter.dimensionAliases = normalized.dimensionFields.reduce((aliases, fieldName) => {
        aliases[fieldName] = normalized.dimensionAliases[fieldName] || this.resolveFieldLabel(fieldName)
        return aliases
      }, {})
      filter.dimensionFormats = normalized.dimensionFields.reduce((formats, fieldName) => {
        formats[fieldName] = normalized.dimensionFormats[fieldName] || 'RAW'
        return formats
      }, {})
      filter.displayStyle = normalized.displayStyle || this.dimensionSelectorDisplayStyle(filter)
      filter.defaultDimensionCodes = this.normalizeDimensionSelectorSelectedCodes(filter, normalized.defaultDimensionCodes)
      filter.optionsConfig = JSON.stringify({
        source: 'DIMENSION_SELECTOR',
        dimensionFields: filter.dimensionFields,
        dimensionAliases: filter.dimensionAliases,
        dimensionFormats: filter.dimensionFormats,
        displayStyle: filter.displayStyle,
        defaultDimensionCodes: filter.defaultDimensionCodes
      })
      if (!filter.filterCode) {
        filter.filterCode = `dimension_${this.filters.indexOf(filter) + 1 || 1}`
      }
    },
    dimensionSelectorAlias(filter, fieldName) {
      const normalized = this.normalizeDimensionSelectorConfig(filter)
      return normalized.dimensionAliases[fieldName] || this.resolveFieldLabel(fieldName)
    },
    setDimensionSelectorAlias(filter, fieldName, value) {
      if (!filter || !fieldName) {
        return
      }
      filter.dimensionAliases = {
        ...(filter.dimensionAliases || {}),
        [fieldName]: value
      }
      this.syncDimensionSelectorConfig(filter)
    },
    dimensionSelectorFormat(filter, fieldName) {
      const normalized = this.normalizeDimensionSelectorConfig(filter)
      return normalized.dimensionFormats[fieldName] || 'RAW'
    },
    setDimensionSelectorFormat(filter, fieldName, value) {
      if (!filter || !fieldName) {
        return
      }
      filter.dimensionFormats = {
        ...(filter.dimensionFormats || {}),
        [fieldName]: value || 'RAW'
      }
      this.syncDimensionSelectorConfig(filter)
    },
    dimensionSelectorItems(filter) {
      const normalized = this.normalizeDimensionSelectorConfig(filter)
      return normalized.dimensionFields.map((fieldName, index) => ({
        fieldName,
        dimensionCode: this.dimensionSelectorCode(filter, fieldName, index),
        dimensionLabel: normalized.dimensionAliases[fieldName] || this.resolveFieldLabel(fieldName),
        formatPattern: normalized.dimensionFormats[fieldName] || 'RAW'
      }))
    },
    dimensionSelectorCode(filter, fieldName, index = 0) {
      const base = this.safeCode(filter?.filterCode || filter?.uid || 'dimension')
      return `${base}_${this.safeCode(fieldName)}`
    },
    legacyDimensionSelectorCode(filter, fieldName, index = 0) {
      const base = this.safeCode(filter?.filterCode || filter?.uid || 'dimension')
      return `${base}_${index}_${this.safeCode(fieldName)}`
    },
    dimensionSelectorTargetItems(target) {
      if (target?.type === 'DIMENSION_SELECTOR') {
        return this.dimensionSelectorComponentItems(target)
      }
      return this.dimensionSelectorItems(target)
    },
    dimensionSelectorFieldNameForCode(target, dimensionCode) {
      const code = String(dimensionCode || '')
      if (!code) {
        return ''
      }
      const items = this.dimensionSelectorTargetItems(target)
      const current = items.find(item => item.dimensionCode === code)
      if (current) {
        return current.fieldName
      }
      const codeTarget = target?.type === 'DIMENSION_SELECTOR' ? this.dimensionSelectorComponentCodeTarget(target) : target
      const legacy = items.find((item, index) => this.legacyDimensionSelectorCode(codeTarget, item.fieldName, index) === code)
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
      return this.dimensionSelectorTargetItems(target)
        .filter(dimension => selected.has(dimension.fieldName))
        .map(dimension => dimension.dimensionCode)
    },
    syncDimensionSelectorComponentConfig(component) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return
      }
      const normalized = this.normalizeDimensionSelectorConfig(component)
      component.dimensionFields = normalized.dimensionFields
      component.dimensionAliases = normalized.dimensionFields.reduce((aliases, fieldName) => {
        aliases[fieldName] = normalized.dimensionAliases[fieldName] || this.resolveFieldLabel(fieldName)
        return aliases
      }, {})
      component.dimensionFormats = normalized.dimensionFields.reduce((formats, fieldName) => {
        formats[fieldName] = normalized.dimensionFormats[fieldName] || 'RAW'
        return formats
      }, {})
      component.selectedDimensionCodes = this.normalizeDimensionSelectorSelectedCodes(component, component.selectedDimensionCodes)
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
    dimensionSelectorComponentItems(component) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return []
      }
      if (this.componentHasOwnDimensionFields(component)) {
        return this.dimensionSelectorItems(this.dimensionSelectorComponentCodeTarget(component))
      }
      return this.analysisDimensionsForSelectorComponent(component)
    },
    selectedDimensionSelectorComponentCodes(component) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return []
      }
      const selected = Array.isArray(component.selectedDimensionCodes) ? component.selectedDimensionCodes.filter(Boolean) : []
      if (selected.length) {
        return selected
      }
      return this.dimensionSelectorComponentItems(component).map(dimension => dimension.dimensionCode)
    },
    setDimensionSelectorComponentSelection(component, dimensionCodes) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return
      }
      const allCodes = this.dimensionSelectorComponentItems(component).map(dimension => dimension.dimensionCode)
      const selected = new Set(this.toDimensionCodeArray(dimensionCodes).filter(code => allCodes.includes(code)))
      component.selectedDimensionCodes = allCodes.filter(code => selected.has(code))
      if (!component.selectedDimensionCodes.length && allCodes.length) {
        component.selectedDimensionCodes = [allCodes[0]]
      }
    },
    dimensionSelectorCodeForField(target, fieldName) {
      if (!target || !fieldName) {
        return ''
      }
      const item = this.dimensionSelectorTargetItems(target).find(dimension => dimension.fieldName === fieldName)
      return item?.dimensionCode || ''
    },
    dimensionSelectorExplicitDefaultCodes(target) {
      if (target?.type === 'DIMENSION_SELECTOR') {
        return Array.isArray(target.selectedDimensionCodes) ? target.selectedDimensionCodes.filter(Boolean) : []
      }
      return Array.isArray(target?.defaultDimensionCodes) ? target.defaultDimensionCodes.filter(Boolean) : []
    },
    dimensionSelectorCurrentDefaultCodes(target) {
      const explicit = this.dimensionSelectorExplicitDefaultCodes(target)
      if (explicit.length) {
        return this.normalizeDimensionSelectorSelectedCodes(target, explicit)
      }
      return this.dimensionSelectorTargetItems(target).map(dimension => dimension.dimensionCode)
    },
    isDimensionSelectorFieldDefaultSelected(target, fieldName) {
      const code = this.dimensionSelectorCodeForField(target, fieldName)
      return Boolean(code && this.dimensionSelectorCurrentDefaultCodes(target).includes(code))
    },
    async setDimensionSelectorFieldDefaultSelected(target, fieldName, checked) {
      const code = this.dimensionSelectorCodeForField(target, fieldName)
      if (!target || !code) {
        return
      }
      const allCodes = this.dimensionSelectorTargetItems(target).map(dimension => dimension.dimensionCode)
      const selected = new Set(this.dimensionSelectorCurrentDefaultCodes(target).filter(item => allCodes.includes(item)))
      if (checked) {
        selected.add(code)
      } else {
        selected.delete(code)
      }
      let nextCodes = allCodes.filter(item => selected.has(item))
      if (!nextCodes.length && allCodes.length) {
        nextCodes = [code]
        ElMessage.warning('维度选择至少保留一个默认字段')
      }
      if (target.type === 'DIMENSION_SELECTOR') {
        target.selectedDimensionCodes = nextCodes
        this.syncDimensionSelectorRuntimeOrder(target)
      } else {
        target.defaultDimensionCodes = nextCodes
        this.syncDimensionSelectorConfig(target)
        this.syncDimensionSelectorRuntimeOrder(target)
      }
      this.syncDimensionSelectorPreviewSelection(target, nextCodes)
      if (this.previewVisible) {
        this.pendingPreviewPayload = this.buildDesignPayload()
        this.resetPreviewTablePages()
        this.resetPreviewAnalysisPages()
        await this.runPreviewWithParams()
      }
    },
    syncDimensionSelectorPreviewSelection(target, dimensionCodes) {
      if (!target) {
        return
      }
      const selectedCodes = this.toDimensionCodeArray(dimensionCodes)
      const key = target.type === 'DIMENSION_SELECTOR'
        ? (target.id || target.filterCode || target.fieldName)
        : (target.filterCode || target.fieldName)
      if (key) {
        this.previewParams[key] = selectedCodes
      }
      if (target.type === 'DIMENSION_SELECTOR') {
        return
      }
      this.flatComponents(this.components)
        .filter(component => component.type === 'DIMENSION_SELECTOR')
        .forEach(component => {
          const dimensionCodesForComponent = this.analysisDimensionsForSelectorComponent(component).map(dimension => dimension.dimensionCode)
          const matched = selectedCodes.filter(code => dimensionCodesForComponent.includes(code))
          if (matched.length) {
            component.selectedDimensionCodes = matched
          }
        })
    },
    addDimensionSelectorFilterField(filter) {
      if (!filter || !this.isDimensionSelectorFilter(filter)) {
        return
      }
      const selected = new Set((filter.dimensionFields || []).filter(Boolean))
      const field = this.dimensionFields.find(item => !selected.has(item.fieldName))
      if (!field?.fieldName) {
        ElMessage.warning('没有可添加的维度字段')
        return
      }
      filter.dimensionFields = [...(filter.dimensionFields || []), field.fieldName]
      this.syncDimensionSelectorConfig(filter)
    },
    setDimensionSelectorFilterField(filter, oldFieldName, nextFieldName) {
      if (!filter || !this.isDimensionSelectorFilter(filter)) {
        return
      }
      if (!nextFieldName) {
        this.removeDimensionSelectorFilterField(filter, oldFieldName)
        return
      }
      const fields = [...(filter.dimensionFields || [])]
      const index = fields.indexOf(oldFieldName)
      if (index < 0) {
        return
      }
      if (fields.some((fieldName, fieldIndex) => fieldName === nextFieldName && fieldIndex !== index)) {
        ElMessage.warning('该维度字段已添加')
        return
      }
      const aliases = { ...(filter.dimensionAliases || {}) }
      const formats = { ...(filter.dimensionFormats || {}) }
      if (oldFieldName && oldFieldName !== nextFieldName) {
        aliases[nextFieldName] = aliases[oldFieldName] || this.resolveFieldLabel(nextFieldName)
        formats[nextFieldName] = formats[oldFieldName] || 'RAW'
        delete aliases[oldFieldName]
        delete formats[oldFieldName]
      }
      fields[index] = nextFieldName
      filter.dimensionFields = fields
      filter.dimensionAliases = aliases
      filter.dimensionFormats = formats
      this.syncDimensionSelectorConfig(filter)
    },
    removeDimensionSelectorFilterField(filter, fieldName) {
      if (!filter || !this.isDimensionSelectorFilter(filter)) {
        return
      }
      filter.dimensionFields = (filter.dimensionFields || []).filter(item => item !== fieldName)
      if (filter.dimensionAliases) {
        delete filter.dimensionAliases[fieldName]
      }
      if (filter.dimensionFormats) {
        delete filter.dimensionFormats[fieldName]
      }
      this.syncDimensionSelectorConfig(filter)
    },
    canMoveDimensionSelectorFilterField(filter, index, offset) {
      const fields = Array.isArray(filter?.dimensionFields) ? filter.dimensionFields : []
      const targetIndex = index + offset
      return this.isDimensionSelectorFilter(filter) && index >= 0 && targetIndex >= 0 && targetIndex < fields.length
    },
    moveDimensionSelectorFilterField(filter, index, offset) {
      if (!this.canMoveDimensionSelectorFilterField(filter, index, offset)) {
        return
      }
      const selectedFields = this.selectedDimensionSelectorFieldNames(filter)
      const fields = [...(filter.dimensionFields || [])]
      const targetIndex = index + offset
      const [moved] = fields.splice(index, 1)
      fields.splice(targetIndex, 0, moved)
      filter.dimensionFields = fields
      this.syncDimensionSelectorConfig(filter)
      this.restoreDimensionSelectorFilterSelection(filter, selectedFields)
    },
    addDimensionSelectorComponentField(component) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return
      }
      const selected = new Set((component.dimensionFields || []).filter(Boolean))
      const field = this.dimensionFieldsForComponent(component).find(item => !selected.has(item.fieldName))
      if (!field?.fieldName) {
        ElMessage.warning('没有可添加的维度字段')
        return
      }
      component.dimensionFields = [...(component.dimensionFields || []), field.fieldName]
      this.syncDimensionSelectorComponentConfig(component)
    },
    setDimensionSelectorComponentField(component, oldFieldName, nextFieldName) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return
      }
      if (!nextFieldName) {
        this.removeDimensionSelectorComponentField(component, oldFieldName)
        return
      }
      const fields = [...(component.dimensionFields || [])]
      const index = fields.indexOf(oldFieldName)
      if (index < 0) {
        return
      }
      if (fields.some((fieldName, fieldIndex) => fieldName === nextFieldName && fieldIndex !== index)) {
        ElMessage.warning('该维度字段已添加')
        return
      }
      const aliases = { ...(component.dimensionAliases || {}) }
      const formats = { ...(component.dimensionFormats || {}) }
      if (oldFieldName && oldFieldName !== nextFieldName) {
        aliases[nextFieldName] = aliases[oldFieldName] || this.resolveFieldLabel(nextFieldName)
        formats[nextFieldName] = formats[oldFieldName] || 'RAW'
        delete aliases[oldFieldName]
        delete formats[oldFieldName]
      }
      fields[index] = nextFieldName
      component.dimensionFields = fields
      component.dimensionAliases = aliases
      component.dimensionFormats = formats
      this.syncDimensionSelectorComponentConfig(component)
    },
    removeDimensionSelectorComponentField(component, fieldName) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return
      }
      component.dimensionFields = (component.dimensionFields || []).filter(item => item !== fieldName)
      if (component.dimensionAliases) {
        delete component.dimensionAliases[fieldName]
      }
      if (component.dimensionFormats) {
        delete component.dimensionFormats[fieldName]
      }
      this.syncDimensionSelectorComponentConfig(component)
    },
    canMoveDimensionSelectorComponentField(component, index, offset) {
      const fields = Array.isArray(component?.dimensionFields) ? component.dimensionFields : []
      const targetIndex = index + offset
      return component?.type === 'DIMENSION_SELECTOR' && index >= 0 && targetIndex >= 0 && targetIndex < fields.length
    },
    moveDimensionSelectorComponentField(component, index, offset) {
      if (!this.canMoveDimensionSelectorComponentField(component, index, offset)) {
        return
      }
      const selectedFields = this.selectedDimensionSelectorFieldNames(component)
      const fields = [...(component.dimensionFields || [])]
      const targetIndex = index + offset
      const [moved] = fields.splice(index, 1)
      fields.splice(targetIndex, 0, moved)
      component.dimensionFields = fields
      this.syncDimensionSelectorComponentConfig(component)
      this.restoreDimensionSelectorComponentSelection(component, selectedFields)
    },
    selectedDimensionSelectorFieldNames(target) {
      const selectedCodes = this.toDimensionCodeArray(target?.defaultDimensionCodes || target?.selectedDimensionCodes)
      if (!selectedCodes.length) {
        return []
      }
      return selectedCodes
        .map(code => this.dimensionSelectorFieldNameForCode(target, code))
        .filter(Boolean)
    },
    restoreDimensionSelectorFilterSelection(filter, selectedFields) {
      if (selectedFields.length) {
        const selectedSet = new Set(selectedFields)
        filter.defaultDimensionCodes = this.dimensionSelectorItems(filter)
          .filter(dimension => selectedSet.has(dimension.fieldName))
          .map(dimension => dimension.dimensionCode)
        this.syncDimensionSelectorConfig(filter)
      }
      this.syncDimensionSelectorRuntimeOrder(filter)
    },
    restoreDimensionSelectorComponentSelection(component, selectedFields) {
      if (selectedFields.length) {
        const selectedSet = new Set(selectedFields)
        component.selectedDimensionCodes = this.dimensionSelectorComponentItems(component)
          .filter(dimension => selectedSet.has(dimension.fieldName))
          .map(dimension => dimension.dimensionCode)
      }
      this.syncDimensionSelectorRuntimeOrder(component)
    },
    syncDimensionSelectorRuntimeOrder(target) {
      if (!target) {
        return
      }
      const key = target.type === 'DIMENSION_SELECTOR'
        ? (target.id || target.filterCode || target.fieldName)
        : (target.filterCode || target.fieldName)
      if (key && this.previewParams[key] !== undefined) {
        const orderedCodes = this.dimensionSelectorTargetItems(target).map(dimension => dimension.dimensionCode)
        const selected = new Set(this.normalizeDimensionSelectorSelectedCodes(target, this.previewParams[key]))
        this.previewParams[key] = selected.size
          ? orderedCodes.filter(code => selected.has(code))
          : orderedCodes
      }
      this.flatComponents(this.components)
        .filter(component => component.type === 'DIMENSION_SELECTOR')
        .forEach(component => {
          const allCodes = this.dimensionSelectorComponentItems(component).map(dimension => dimension.dimensionCode)
          const selected = new Set(this.normalizeDimensionSelectorSelectedCodes(component, component.selectedDimensionCodes))
          if (selected.size) {
            component.selectedDimensionCodes = allCodes.filter(code => selected.has(code))
          }
        })
    },
    dimensionSelectorDefaultCodes(filter) {
      const normalized = this.normalizeDimensionSelectorConfig(filter)
      return this.normalizeDimensionSelectorSelectedCodes(filter, normalized.defaultDimensionCodes)
    },
    setDimensionSelectorDefaultCodes(filter, value) {
      if (!filter) {
        return
      }
      filter.defaultDimensionCodes = this.normalizeDimensionSelectorSelectedCodes(filter, value)
      this.syncDimensionSelectorConfig(filter)
    },
    normalizeFilterOptionState(optionsConfig) {
      const config = this.parseOptionsConfig(optionsConfig)
      if (config.source === 'DIMENSION_SELECTOR') {
        return {
          optionText: '',
          optionSource: 'STATIC',
          dimId: null,
          parentFilterCode: '',
          cascadeEnabled: false,
          cascadeField: '',
          dimensionFields: Array.isArray(config.dimensionFields) ? config.dimensionFields : [],
          dimensionAliases: config.dimensionAliases || {},
          dimensionFormats: config.dimensionFormats || {},
          displayStyle: this.normalizeDimensionSelectorDisplayStyle(config.displayStyle, ''),
          defaultDimensionCodes: Array.isArray(config.defaultDimensionCodes) ? config.defaultDimensionCodes : []
        }
      }
      const source = config.source === 'DIM' || config.dimId ? 'DIM' : 'STATIC'
      const cascadeEnabled = source === 'DIM' && (config.cascadeEnabled === true || Boolean(config.parentFilterCode))
      return {
        optionText: this.optionsConfigToText(config),
        optionSource: source,
        dimId: config.dimId || null,
        parentFilterCode: cascadeEnabled ? (config.parentFilterCode || '') : '',
        cascadeEnabled,
        cascadeField: config.cascadeField || config.parentRelCol || config.relCol || '',
        tree: config.tree === true,
        multiple: config.multiple === true,
        optionPageEnabled: config.optionPageEnabled === true,
        optionPageSize: this.normalizeOptionPageSize(config.optionPageSize)
      }
    },
    parseOptionsConfig(optionsConfig) {
      try {
        return typeof optionsConfig === 'string' ? JSON.parse(optionsConfig || '{}') : (optionsConfig || {})
      } catch (e) {
        return {}
      }
    },
    dimDefineById(dimId) {
      if (dimId === null || dimId === undefined || dimId === '') {
        return null
      }
      return this.dimDefines.find(dim => String(dim.dimId) === String(dimId)) || null
    },
    dimCascadeField(dim) {
      if (!dim) {
        return ''
      }
      return dim.relCol || dim.parentRelCol || dim.parentValueCol || dim.parentCodeCol || dim.parentCol || dim.parentField || ''
    },
    cascadeFieldOptions(filter) {
      const relCol = this.dimCascadeField(this.dimDefineById(filter?.dimId))
      const fallback = filter?.cascadeField || ''
      const value = relCol || fallback
      return value ? [{ label: value, value }] : []
    },
    filterCascadeAvailable(filter) {
      if (filter?.componentType !== 'SELECT' || filter.optionSource !== 'DIM' || !filter.dimId) {
        return false
      }
      const dim = this.dimDefineById(filter.dimId)
      if (!dim) {
        return Boolean(filter.cascadeField || filter.parentFilterCode)
      }
      return Boolean(this.dimCascadeField(dim))
    },
    isCascadeFilter(filter) {
      return this.filterCascadeAvailable(filter) && filter.cascadeEnabled === true
    },
    normalizeFilterCascade(filter) {
      if (!filter || !this.isOptionFilter(filter)) {
        return
      }
      if (!this.filterCascadeAvailable(filter)) {
        filter.cascadeEnabled = false
        filter.parentFilterCode = ''
        filter.cascadeField = ''
        return
      }
      const relCol = this.dimCascadeField(this.dimDefineById(filter.dimId))
      if (filter.cascadeEnabled) {
        filter.cascadeField = relCol || filter.cascadeField || ''
      } else {
        filter.parentFilterCode = ''
        filter.cascadeField = ''
      }
    },
    onFilterDimChange(filter) {
      if (!filter) {
        return
      }
      this.normalizeFilterCascade(filter)
      this.syncFilterOptionConfig(filter)
    },
    onFilterCascadeChange(filter, value) {
      if (!filter) {
        return
      }
      if (value === true && !this.filterCascadeAvailable(filter)) {
        filter.cascadeEnabled = false
        filter.parentFilterCode = ''
        filter.cascadeField = ''
        ElMessage.warning('当前码表未配置父级关联字段，不能开启级联')
      } else {
        filter.cascadeEnabled = value === true
      }
      this.normalizeFilterCascade(filter)
      this.syncFilterOptionConfig(filter)
    },
    syncFilterOptionConfig(filter) {
      if (!filter || !this.isOptionFilter(filter)) {
        return
      }
      if (filter.optionSource === 'DIM') {
        this.normalizeFilterCascade(filter)
        const cascadeEnabled = this.isCascadeFilter(filter)
        const cascadeField = cascadeEnabled ? (filter.cascadeField || this.dimCascadeField(this.dimDefineById(filter.dimId))) : ''
        filter.optionsConfig = JSON.stringify({
          source: 'DIM',
          dimId: filter.dimId || null,
          cascadeEnabled,
          cascadeField,
          relCol: cascadeField,
          parentFilterCode: cascadeEnabled ? (filter.parentFilterCode || '') : '',
          tree: filter.componentType === 'TREE_SELECT',
          multiple: this.isMultipleFilter(filter),
          optionPageEnabled: filter.componentType === 'SELECT' && filter.optionPageEnabled === true,
          optionPageSize: this.normalizeOptionPageSize(filter.optionPageSize)
        })
      } else {
        filter.cascadeEnabled = false
        filter.parentFilterCode = ''
        filter.cascadeField = ''
        filter.optionsConfig = this.optionTextToConfig(
          filter.optionText,
          this.isMultipleFilter(filter),
          {
            optionPageEnabled: filter.componentType === 'SELECT' && filter.optionPageEnabled === true,
            optionPageSize: this.normalizeOptionPageSize(filter.optionPageSize)
          }
        )
      }
      this.loadDimOptionsForFilter(filter)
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
    isMultipleFilter(filter) {
      if (!filter || !this.isOptionFilter(filter)) {
        return false
      }
      if (filter.multiple === true || filter.operatorCode === 'IN') {
        return true
      }
      const config = this.parseOptionsConfig(filter.optionsConfig)
      return config.multiple === true
    },
    onFilterMultipleChange(filter) {
      if (!filter || !this.isOptionFilter(filter)) {
        return
      }
      if (filter.multiple) {
        filter.operatorCode = 'IN'
      } else if (filter.operatorCode === 'IN') {
        filter.operatorCode = 'EQ'
      }
      const key = filter.filterCode || filter.fieldName
      if (key && this.previewParams[key] !== undefined) {
        this.previewParams[key] = filter.multiple
          ? (Array.isArray(this.previewParams[key]) ? this.previewParams[key] : [this.previewParams[key]].filter(Boolean))
          : (Array.isArray(this.previewParams[key]) ? this.previewParams[key][0] || '' : this.previewParams[key])
      }
      this.syncFilterOptionConfig(filter)
    },
    parentFilterCandidates(currentFilter) {
      const currentCode = currentFilter?.filterCode || currentFilter?.fieldName || currentFilter?.uid
      return this.filters.filter(filter => {
        const code = filter.filterCode || filter.fieldName || filter.uid
        return code && code !== currentCode
      })
    },
    cascadeParentFilterCandidates(currentFilter) {
      const currentCode = currentFilter?.filterCode || currentFilter?.fieldName || currentFilter?.uid
      return this.filters.filter(filter => {
        const code = filter.filterCode || filter.fieldName || filter.uid
        return code && code !== currentCode && filter.componentType === 'SELECT'
      })
    },
    cascadeParentCode(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const enabled = filter?.componentType === 'SELECT' &&
        (filter?.cascadeEnabled === true || config.cascadeEnabled === true || Boolean(filter?.parentFilterCode || config.parentFilterCode))
      return enabled ? (filter?.parentFilterCode || config.parentFilterCode || '') : ''
    },
    filterCanvasStyle(filter) {
      const width = Math.max(3, Math.min(Number(filter.w) || 3, 12))
      return { gridColumn: `span ${width}` }
    },
    filterComponentName(type) {
      const names = {
        INPUT: '输入框',
        DATE: '日期',
        DATE_RANGE: '日期范围',
        SELECT: '下拉框',
        TREE_SELECT: '树形选择',
        DIMENSION_SELECTOR: '维度选择'
      }
      return names[type] || '输入框'
    },
    filterIcon(filter) {
      if (filter.componentType === 'DIMENSION_SELECTOR') {
        return 'DataAnalysis'
      }
      if (['DATE', 'DATE_RANGE'].includes(filter.componentType)) {
        return 'Calendar'
      }
      if (['SELECT', 'TREE_SELECT'].includes(filter.componentType)) {
        return 'Search'
      }
      return 'Edit'
    },
    normalizeTableColumns(columns = [], fields = []) {
      const columnByField = new Map((columns || []).map(column => [column.fieldName || column.columnCode, column]))
      return (fields || []).filter(Boolean).map((fieldName, index) => {
        const column = columnByField.get(fieldName) || {}
        return {
          fieldName,
          columnCode: column.columnCode || fieldName,
          columnLabel: column.columnLabel || this.resolveFieldLabel(fieldName),
          width: Number(column.width) || 140,
          align: column.align || 'left',
          fixed: column.fixed || '',
          formatPattern: column.formatPattern || 'RAW',
          sensitiveFlag: Number(column.sensitiveFlag) === 1 ? 1 : 0,
          maskPattern: Number(column.sensitiveFlag) === 1 ? (column.maskPattern || 'FULL') : '',
          sortNo: index
        }
      })
    },
    syncColumnMaskPattern(column) {
      if (!column) {
        return
      }
      if (Number(column.sensitiveFlag) === 1) {
        column.maskPattern = column.maskPattern || 'FULL'
      } else {
        column.maskPattern = ''
      }
    },
    syncTableColumns(component) {
      component.columns = this.normalizeTableColumns(component.columns || [], component.fields || [])
    },
    columnKey(column) {
      return column?.columnCode || column?.fieldName || ''
    },
    isSelectedTableColumn(component, column) {
      return this.selectedId === component.id && this.selectedColumnKey === this.columnKey(column)
    },
    selectTableColumn(component, column) {
      this.selectedId = component.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = this.columnKey(column)
    },
    analysisDimensionColumnKey(dimensionCode) {
      return `analysis_dimension:${dimensionCode || ''}`
    },
    analysisMetricColumnKey(component, metric) {
      const metricCode = metric?.metricCode || this.analysisMetricCode(component, metric?.fieldName || '', metric?.index || 0)
      return `analysis_metric:${metricCode}`
    },
    analysisColumnItems(component) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return []
      }
      const dimensionColumns = this.selectedAnalysisDimensions(component).map((dimension, index) => ({
        key: this.analysisDimensionColumnKey(dimension.dimensionCode),
        type: 'DIMENSION',
        index,
        dimensionCode: dimension.dimensionCode,
        fieldName: dimension.fieldName,
        label: dimension.dimensionLabel,
        width: this.analysisColumnWidth(component, this.analysisDimensionColumnKey(dimension.dimensionCode), 160)
      }))
      const metricColumns = this.analysisMetricFields(component).map(metric => ({
        key: this.analysisMetricColumnKey(component, metric),
        type: 'METRIC',
        index: metric.index,
        metricCode: metric.metricCode || this.analysisMetricCode(component, metric.fieldName, metric.index),
        fieldName: metric.fieldName,
        label: metric.label || this.resolveFieldLabel(metric.fieldName),
        width: this.analysisColumnWidth(component, this.analysisMetricColumnKey(component, metric), 120),
        metric
      }))
      return [...dimensionColumns, ...metricColumns]
    },
    analysisColumnWidth(component, columnKey, fallback = 120) {
      const widths = component?.analysisColumnWidths && typeof component.analysisColumnWidths === 'object'
        ? component.analysisColumnWidths
        : {}
      const width = Number(widths[columnKey])
      if (!Number.isFinite(width) || width <= 0) {
        return fallback
      }
      return Math.max(80, Math.min(Math.floor(width), 520))
    },
    setAnalysisColumnWidth(component, column, value) {
      if (!component || !column?.key) {
        return
      }
      const width = Math.max(80, Math.min(Math.floor(Number(value) || 0), 520))
      component.analysisColumnWidths = {
        ...(component.analysisColumnWidths || {}),
        [column.key]: width
      }
    },
    isSelectedAnalysisColumn(component, columnKey) {
      return this.selectedId === component.id && this.selectedColumnKey === columnKey
    },
    selectAnalysisColumn(component, columnKey) {
      this.selectedId = component.id
      this.selectedFilterUid = ''
      this.selectedColumnKey = columnKey
    },
    analysisColumnDrillEnabled(component, column) {
      if (!component || !column) {
        return false
      }
      if (column.type === 'DIMENSION') {
        return false
      }
      return Number(column.metric?.drillEnabled) === 1
    },
    setAnalysisColumnDrillEnabled(component, column, enabled) {
      if (!component || !column) {
        return
      }
      if (column.type === 'DIMENSION') {
        return
      }
      const metrics = this.analysisMetricFields(component)
      const metric = metrics.find(item => this.analysisMetricColumnKey(component, item) === column.key)
      if (metric) {
        metric.drillEnabled = enabled ? 1 : 0
        if (!enabled) {
          metric.drillDatasetCode = ''
        }
      }
      component.metrics = metrics
    },
    setAnalysisColumnDrillDataset(component, column, datasetCode) {
      if (!component || !column || column.type !== 'METRIC') {
        return
      }
      const metrics = this.analysisMetricFields(component)
      const metric = metrics.find(item => this.analysisMetricColumnKey(component, item) === column.key)
      if (metric) {
        const previousDatasetCode = metric.drillDatasetCode || ''
        metric.drillDatasetCode = datasetCode || ''
        const hasDrillDataset = Boolean(metric.drillDatasetCode)
        metric.drillEnabled = hasDrillDataset || Number(metric.drillEnabled) === 1 ? 1 : 0
        if (previousDatasetCode !== metric.drillDatasetCode) {
          metric.drillColumns = []
        }
      }
      component.metrics = metrics
    },
    setAnalysisMetricColumnLabel(component, column, label) {
      if (!component || !column || column.type !== 'METRIC') {
        return
      }
      const metrics = this.analysisMetricFields(component)
      const metric = metrics.find(item => this.analysisMetricColumnKey(component, item) === column.key)
      if (metric) {
        metric.label = label
      }
      component.metrics = metrics
      this.syncAnalysisTableConfig(component)
    },
    startTableColumnDrag(component, index) {
      this.tableColumnDrag = {
        componentId: component.id,
        fromIndex: index,
        overIndex: index
      }
      this.selectedId = component.id
      this.selectedFilterUid = ''
    },
    enterTableColumnDrag(component, index) {
      if (!this.tableColumnDrag || this.tableColumnDrag.componentId !== component.id) {
        return
      }
      this.tableColumnDrag.overIndex = index
    },
    dropTableColumnDrag(component, index) {
      if (!this.tableColumnDrag || this.tableColumnDrag.componentId !== component.id) {
        this.endTableColumnDrag()
        return
      }
      this.moveTableColumnTo(component, this.tableColumnDrag.fromIndex, index)
      this.endTableColumnDrag()
    },
    endTableColumnDrag() {
      this.tableColumnDrag = null
    },
    isDraggingTableColumn(component, column) {
      if (!this.tableColumnDrag || this.tableColumnDrag.componentId !== component.id) {
        return false
      }
      const columns = this.runtimeDesignerTableColumns(component)
      return columns[this.tableColumnDrag.fromIndex]?.fieldName === column.fieldName
    },
    isTableColumnDragOver(component, column) {
      if (!this.tableColumnDrag || this.tableColumnDrag.componentId !== component.id) {
        return false
      }
      const columns = this.runtimeDesignerTableColumns(component)
      return columns[this.tableColumnDrag.overIndex]?.fieldName === column.fieldName &&
        this.tableColumnDrag.overIndex !== this.tableColumnDrag.fromIndex
    },
    addTableField(fieldName) {
      if (!fieldName || !this.selectedComponent || this.selectedComponent.type !== 'TABLE') {
        return
      }
      const fields = Array.from(new Set([...(this.selectedComponent.fields || []), fieldName]))
      this.selectedComponent.fields = fields
      this.syncTableColumns(this.selectedComponent)
      const column = (this.selectedComponent.columns || []).find(item => item.fieldName === fieldName)
      if (column) {
        this.selectedColumnKey = this.columnKey(column)
      }
    },
    addFilteredTableFields() {
      if (!this.selectedComponent || this.selectedComponent.type !== 'TABLE') {
        return
      }
      const fieldNames = this.filteredAvailableTableFields.map(field => field.fieldName).filter(Boolean)
      if (!fieldNames.length) {
        return
      }
      this.selectedComponent.fields = Array.from(new Set([...(this.selectedComponent.fields || []), ...fieldNames]))
      this.syncTableColumns(this.selectedComponent)
    },
    runtimeDesignerTableColumns(component) {
      if (Array.isArray(component.columns) && component.columns.length) {
        return component.columns
      }
      return this.normalizeTableColumns([], component.fields || [])
    },
    previewTableColumns(component) {
      const columns = Array.isArray(component.columns) && component.columns.length
        ? component.columns
        : this.normalizeTableColumns([], component.fields || [])
      return columns
        .filter(column => column.fieldName)
        .map(column => ({
          fieldName: column.fieldName,
          columnCode: column.columnCode || column.fieldName,
          columnLabel: column.columnLabel || this.resolveFieldLabel(column.fieldName),
          width: Number(column.width) || 140,
          align: column.align || 'left',
          formatPattern: column.formatPattern || 'RAW',
          visibleFlag: Number(column.visibleFlag) === 0 ? 0 : 1,
          sortNo: Number(column.sortNo) || 0
        }))
    },
    previewVisibleTableColumns(component) {
      return this.previewTableColumns(component).filter(column => Number(column.visibleFlag) !== 0)
    },
    previewFallbackColumnWidth(field) {
      const table = this.flatComponents(this.previewComponents).find(component => component.type === 'TABLE') ||
        this.flatComponents(this.components).find(component => component.type === 'TABLE')
      const column = (table?.columns || []).find(item => item.fieldName === field?.fieldName || item.columnCode === field?.fieldName)
      return Number(column?.width) || Number(field?.width) || 140
    },
    normalizeDraggedColumnWidth(value) {
      const width = Math.floor(Number(value) || 0)
      if (!Number.isFinite(width) || width <= 0) {
        return 140
      }
      return Math.max(80, Math.min(width, 720))
    },
    onPreviewTableColumnResize(component, tableColumn, newWidth) {
      const fieldName = tableColumn?.property
      if (!component || !fieldName) {
        return
      }
      const width = this.normalizeDraggedColumnWidth(newWidth)
      component.columns = this.runtimeDesignerTableColumns(component).map(column =>
        (column.fieldName === fieldName || column.columnCode === fieldName) ? { ...column, width } : column
      )
      component.fields = component.columns.map(column => column.fieldName).filter(Boolean)
    },
    onPreviewAnalysisColumnResize(component, tableColumn, newWidth) {
      const field = { fieldName: tableColumn?.property }
      const columnKey = this.previewAnalysisColumnKey(component, field)
      this.setAnalysisColumnWidth(component, { key: columnKey }, this.normalizeDraggedColumnWidth(newWidth))
    },
    onPreviewFallbackColumnResize(tableColumn, newWidth) {
      const fieldName = tableColumn?.property
      const field = this.previewFields.find(item => item.fieldName === fieldName)
      if (field) {
        field.width = this.normalizeDraggedColumnWidth(newWidth)
      }
    },
    onPreviewAnalysisDrillColumnResize(tableColumn, newWidth) {
      const fieldName = tableColumn?.property
      const component = this.previewAnalysisDrill.component
      const metric = this.previewAnalysisDrillMetric(component)
      const width = this.normalizeDraggedColumnWidth(newWidth)
      const metricColumn = this.metricDrillColumn(metric, fieldName)
      if (metricColumn && metric) {
        metric.drillColumns = this.normalizeDrillColumns(metric.drillColumns).map(column =>
          (column.fieldName === fieldName || column.columnCode === fieldName) ? { ...column, width } : column
        )
        component.metrics = this.analysisMetricFields(component).map(item =>
          item.metricCode === metric.metricCode ? { ...item, drillColumns: metric.drillColumns } : item
        )
        return
      }
      const field = this.previewAnalysisDrill.fields.find(item => item.fieldName === fieldName)
      if (field) {
        field.width = width
      }
    },
    isPreviewConfigurableTable(component) {
      return ['TABLE', 'ANALYSIS_TABLE'].includes(component?.type)
    },
    tableSettingColumn(item = {}) {
      const fieldName = item.fieldName || item.columnCode || ''
      return {
        fieldName,
        columnCode: item.columnCode || fieldName,
        columnLabel: item.columnLabel || item.fieldLabel || this.resolveFieldLabel(fieldName),
        width: this.normalizeDraggedColumnWidth(item.width || 140),
        visibleFlag: Number(item.visibleFlag) === 0 ? 0 : 1,
        formatPattern: item.formatPattern || 'RAW',
        align: item.align || 'left',
        sortNo: Number(item.sortNo) || 0
      }
    },
    openPreviewColumnSettings(component) {
      if (component?.type === 'TABLE') {
        this.tableColumnDialog = {
          visible: true,
          title: `${component.title || '明细表格'} - 列设置`,
          subtitle: '选择展示列、调整顺序和列宽',
          scope: 'PREVIEW_TABLE',
          componentId: component.id,
          columns: this.previewTableColumns(component).map(column => this.tableSettingColumn(column))
        }
        return
      }
      if (component?.type === 'ANALYSIS_TABLE') {
        const hidden = new Set(Array.isArray(component.analysisHiddenColumns) ? component.analysisHiddenColumns : [])
        this.tableColumnDialog = {
          visible: true,
          title: `${component.title || '分析表格'} - 列设置`,
          subtitle: '仅影响分析表格展示，不改变维度查询逻辑',
          scope: 'PREVIEW_ANALYSIS',
          componentId: component.id,
          columns: this.previewVisibleAnalysisFieldCandidates(component).map(field => this.tableSettingColumn({
            fieldName: field.fieldName,
            columnCode: field.fieldName,
            columnLabel: field.fieldLabel || field.fieldName,
            width: this.previewAnalysisColumnWidth(component, field),
            visibleFlag: hidden.has(field.fieldName) ? 0 : 1,
            formatPattern: field.formatPattern || 'RAW'
          }))
        }
      }
    },
    previewVisibleAnalysisFieldCandidates(component) {
      const fields = this.previewAnalysisFields(component)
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
    openPreviewFallbackColumnSettings() {
      this.tableColumnDialog = {
        visible: true,
        title: '明细数据 - 列设置',
        subtitle: '调整当前预览结果展示列',
        scope: 'PREVIEW_FALLBACK',
        componentId: '',
        columns: this.previewFields.map(field => this.tableSettingColumn({
          ...field,
          columnLabel: field.fieldLabel || field.fieldName,
          visibleFlag: Number(field.visibleFlag) === 0 ? 0 : 1,
          width: this.previewFallbackColumnWidth(field)
        }))
      }
    },
    previewVisibleFallbackFields() {
      return this.previewFields.filter(field => Number(field.visibleFlag) !== 0)
    },
    openPreviewDrillColumnSettings() {
      const component = this.previewAnalysisDrill.component
      const metric = this.previewAnalysisDrillMetric(component)
      const configured = this.metricVisibleDrillColumns(metric)
      const source = configured.length ? configured : this.previewAnalysisDrill.fields
      this.tableColumnDialog = {
        visible: true,
        title: `${this.previewAnalysisDrillTitle} - 列设置`,
        subtitle: '调整当前下钻明细展示列',
        scope: 'PREVIEW_DRILL',
        componentId: component?.id || '',
        columns: source.map(field => this.tableSettingColumn({
          ...field,
          columnCode: field.columnCode || field.fieldName,
          columnLabel: field.columnLabel || field.fieldLabel || field.fieldName,
          width: this.previewAnalysisDrillColumnWidth(field),
          visibleFlag: Number(field.visibleFlag) === 0 ? 0 : 1,
          formatPattern: this.previewAnalysisDrillFormatPattern(field, '')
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
      if (scope === 'PREVIEW_TABLE') {
        const component = this.findComponentById(this.tableColumnDialog.componentId, this.previewComponents) ||
          this.findComponentById(this.tableColumnDialog.componentId, this.components)
        if (component) {
          component.columns = columns
          component.fields = columns.map(column => column.fieldName).filter(Boolean)
        }
      } else if (scope === 'PREVIEW_ANALYSIS') {
        const component = this.findComponentById(this.tableColumnDialog.componentId, this.previewComponents) ||
          this.findComponentById(this.tableColumnDialog.componentId, this.components)
        if (component) {
          component.analysisColumnOrder = columns.map(column => column.fieldName)
          component.analysisHiddenColumns = columns.filter(column => Number(column.visibleFlag) === 0).map(column => column.fieldName)
          columns.forEach(column => {
            this.setAnalysisColumnWidth(component, { key: this.previewAnalysisColumnKey(component, { fieldName: column.fieldName }) }, column.width)
          })
        }
      } else if (scope === 'PREVIEW_FALLBACK') {
        this.previewFields = columns.map(column => ({
          ...(this.previewFields.find(field => field.fieldName === column.fieldName) || {}),
          fieldName: column.fieldName,
          fieldLabel: column.columnLabel,
          width: column.width,
          visibleFlag: column.visibleFlag
        }))
      } else if (scope === 'PREVIEW_DRILL') {
        const component = this.previewAnalysisDrill.component
        const metric = this.previewAnalysisDrillMetric(component)
        if (metric) {
          metric.drillColumns = columns.map(column => this.normalizeDrillColumn({
            ...column,
            columnCode: column.columnCode || column.fieldName,
            columnLabel: column.columnLabel
          }))
          component.metrics = this.analysisMetricFields(component).map(item =>
            item.metricCode === metric.metricCode ? { ...item, drillColumns: metric.drillColumns } : item
          )
        } else {
          this.previewAnalysisDrill.fields = columns.map(column => ({
            ...(this.previewAnalysisDrill.fields.find(field => field.fieldName === column.fieldName) || {}),
            fieldName: column.fieldName,
            fieldLabel: column.columnLabel,
            width: column.width,
            visibleFlag: column.visibleFlag
          }))
        }
      }
      this.tableColumnDialog.visible = false
    },
    exportPreviewComponentTable(component) {
      if (component?.type === 'TABLE') {
        this.exportTableAsExcel(
          this.previewVisibleTableColumns(component).map(column => ({
            fieldName: column.fieldName,
            label: column.columnLabel || this.resolveFieldLabel(column.fieldName),
            formatPattern: column.formatPattern || 'RAW'
          })),
          this.previewTableRows(component),
          component.title || '明细表格'
        )
        return
      }
      if (component?.type === 'ANALYSIS_TABLE') {
        this.exportTableAsExcel(
          this.previewVisibleAnalysisFields(component).map(field => ({
            fieldName: field.fieldName,
            label: field.fieldLabel || field.fieldName,
            formatPattern: field.formatPattern || 'RAW'
          })),
          this.previewAnalysisRows(component),
          component.title || '分析表格'
        )
      }
    },
    exportPreviewFallback() {
      this.exportTableAsExcel(
        this.previewVisibleFallbackFields().map(field => ({
          fieldName: field.fieldName,
          label: field.fieldLabel || field.fieldName,
          formatPattern: field.formatPattern || 'RAW'
        })),
        this.previewRows,
        this.template.templateName || '明细数据'
      )
    },
    exportPreviewAnalysisDrill() {
      this.exportTableAsExcel(
        this.previewVisibleAnalysisDrillFields().map(field => ({
          fieldName: field.fieldName,
          label: field.fieldLabel || field.columnLabel || field.fieldName,
          formatPattern: this.previewAnalysisDrillFormatPattern(field, '')
        })),
        this.previewAnalysisDrill.rows,
        this.previewAnalysisDrillTitle || '下钻明细'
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
    safeTablePageSize(value) {
      const number = Number(value)
      if (!Number.isFinite(number) || number < 1) {
        return 20
      }
      return Math.max(5, Math.min(Math.floor(number), 200))
    },
    mainTableComponent() {
      return this.flatComponents(this.previewComponents).find(component => component.type === 'TABLE') ||
        this.flatComponents(this.components).find(component => component.type === 'TABLE')
    },
    previewPageSize(component) {
      return this.safeTablePageSize(component?.pageSize || this.mainTableComponent()?.pageSize || this.previewDefaultPageSize)
    },
    previewTableKey(component) {
      return component?.id || '__default__'
    },
    ensurePreviewTableState(component) {
      const key = this.previewTableKey(component)
      if (!this.previewTableState[key]) {
        this.previewTableState[key] = {
          fields: [],
          rows: [],
          total: 0,
          pageNum: 1,
          pageSize: this.previewPageSize(component)
        }
      }
      return this.previewTableState[key]
    },
    setPreviewTableStateFromResponse(componentId, data = {}) {
      const key = componentId || '__default__'
      const current = this.previewTableState[key] || {
        pageNum: 1,
        pageSize: this.previewDefaultPageSize
      }
      this.previewTableState[key] = {
        ...current,
        fields: data.fields || [],
        rows: data.rows || [],
        total: data.total ?? (data.rows || []).length,
        pageNum: data.pageNum || current.pageNum || 1,
        pageSize: data.pageSize || current.pageSize || this.previewDefaultPageSize
      }
    },
    previewTableStateFor(component) {
      return this.previewTableState[this.previewTableKey(component)] || this.ensurePreviewTableState(component)
    },
    previewTableRows(component) {
      return this.previewTableStateFor(component).rows || []
    },
    previewTableTotal(component) {
      return this.previewTableStateFor(component).total || 0
    },
    previewTablePageNum(component) {
      return this.previewTableStateFor(component).pageNum || 1
    },
    previewTablePageSize(component) {
      return this.safeTablePageSize(this.previewTableStateFor(component).pageSize || component?.pageSize || this.previewDefaultPageSize)
    },
    moveTableColumn(index, offset) {
      const component = this.selectedComponent
      if (!component || component.type !== 'TABLE') {
        return
      }
      this.moveTableColumnTo(component, index, index + offset)
    },
    moveTableColumnTo(component, fromIndex, toIndex) {
      if (!component || component.type !== 'TABLE') {
        return
      }
      const columns = [...this.runtimeDesignerTableColumns(component)]
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= columns.length || toIndex >= columns.length || fromIndex === toIndex) {
        return
      }
      const [moved] = columns.splice(fromIndex, 1)
      columns.splice(toIndex, 0, moved)
      component.columns = columns.map((column, sortNo) => ({ ...column, sortNo }))
      component.fields = component.columns.map(column => column.fieldName).filter(Boolean)
    },
    selectedColumnIndex() {
      if (!this.selectedComponent || this.selectedComponent.type !== 'TABLE') {
        return -1
      }
      return (this.selectedComponent.columns || []).findIndex(column => this.columnKey(column) === this.selectedColumnKey)
    },
    moveSelectedColumn(offset) {
      const index = this.selectedColumnIndex()
      if (index < 0) {
        return
      }
      this.moveTableColumn(index, offset)
    },
    removeTableColumn(column) {
      if (!column) {
        return
      }
      const component = this.selectedComponent
      if (!component || component.type !== 'TABLE') {
        return
      }
      component.columns = (component.columns || []).filter(item => this.columnKey(item) !== this.columnKey(column))
      component.fields = (component.fields || []).filter(fieldName => fieldName !== column.fieldName)
      if (this.selectedColumnKey === this.columnKey(column)) {
        this.selectedColumnKey = ''
      }
    },
    removeSelectedColumn() {
      const component = this.selectedComponent
      const index = this.selectedColumnIndex()
      if (!component || index < 0) {
        return
      }
      const removed = component.columns[index]
      component.columns.splice(index, 1)
      component.fields = (component.fields || []).filter(fieldName => fieldName !== removed.fieldName)
      this.selectedColumnKey = ''
    },
    optionsConfigToText(optionsConfig) {
      try {
        const config = typeof optionsConfig === 'string' ? JSON.parse(optionsConfig || '{}') : (optionsConfig || {})
        if (config.source === 'DIM' || config.dimId) {
          return ''
        }
        const options = Array.isArray(config.options) ? config.options : []
        return options.map(option => {
          if (typeof option === 'string') {
            return option
          }
          return option.label && option.value && option.label !== option.value ? `${option.value}=${option.label}` : (option.value || option.label || '')
        }).filter(Boolean).join('\n')
      } catch (e) {
        return ''
      }
    },
    optionTextToConfig(optionText, multiple = false, optionConfig = {}) {
      const options = String(optionText || '')
        .split(/\r?\n/)
        .map(item => item.trim())
        .filter(Boolean)
        .map(item => {
          const index = item.indexOf('=')
          if (index > 0) {
            return { value: item.slice(0, index).trim(), label: item.slice(index + 1).trim() }
          }
          return { value: item, label: item }
        })
      return JSON.stringify({
        source: 'STATIC',
        options,
        multiple: multiple === true,
        optionPageEnabled: optionConfig.optionPageEnabled === true,
        optionPageSize: this.normalizeOptionPageSize(optionConfig.optionPageSize)
      })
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
    async searchDimDefines(keyword = '') {
      this.dimLoading = true
      try {
        const res = await listDimDefines({ keyword, isValid: 1, pageNum: 1, pageSize: 100 })
        this.dimDefines = res.data?.rows || []
      } finally {
        this.dimLoading = false
      }
    },
    async ensureDimDefines() {
      if (!this.dimDefines.length) {
        await this.searchDimDefines('')
      }
    },
    async loadDimOptionsForFilters() {
      await Promise.all(this.filters
        .filter(filter => this.isOptionFilter(filter))
        .map(filter => this.loadDimOptionsForFilter(filter)))
    },
    async loadDimOptionsForFilter(filter) {
      const config = this.parseOptionsConfig(filter?.optionsConfig)
      const dimId = filter?.dimId || config.dimId
      if (!(config.source === 'DIM' || dimId) || !dimId) {
        return
      }
      const cascadeEnabled = filter.componentType === 'SELECT' &&
        (filter.cascadeEnabled === true || config.cascadeEnabled === true || Boolean(filter.parentFilterCode || config.parentFilterCode))
      const parentFilterCode = cascadeEnabled ? (filter.parentFilterCode || config.parentFilterCode || '') : ''
      const cascadeField = cascadeEnabled ? (filter.cascadeField || config.cascadeField || config.relCol || '') : ''
      const parentValue = filter.componentType === 'TREE_SELECT' ? '' : (parentFilterCode ? this.previewParams[parentFilterCode] : '')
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
      const cascadeField = filter?.cascadeField || config.cascadeField || config.relCol || ''
      return `${filter?.filterCode || filter?.fieldName || filter?.uid || ''}:${filter?.dimId || config.dimId || ''}:${cascadeField}:${parentValue || ''}`
    },
    buildPreviewParams() {
      const params = {}
      this.filters
        .filter(filter => filter.fieldName && filter.componentType !== 'DIMENSION_SELECTOR')
        .forEach(filter => {
          const key = filter.filterCode || filter.fieldName
          const value = this.previewParams[key]
          const empty = value === undefined || value === null || value === '' ||
            value === ALL_OPTION_VALUE ||
            (Array.isArray(value) && (value.length === 0 || value.includes(ALL_OPTION_VALUE)))
          if (!empty) {
            params[key] = Array.isArray(value) ? [...value] : value
          }
        })
      return params
    },
    validatePreviewParams() {
      for (const filter of this.filters.filter(item => item.fieldName && item.componentType !== 'DIMENSION_SELECTOR')) {
        const key = filter.filterCode || filter.fieldName
        const value = this.previewParams[key]
        const empty = value === undefined || value === null || value === '' ||
          (Array.isArray(value) && value.length === 0)
        if (filter.requiredFlag === 1 && empty) {
          return { valid: false, message: `请填写预览必填条件：${filter.filterLabel || this.resolveFieldLabel(filter.fieldName)}` }
        }
        if (!empty && (filter.operatorCode === 'BETWEEN' || filter.componentType === 'DATE_RANGE')) {
          if (!Array.isArray(value) || value.length < 2 || !value[0] || !value[1]) {
            return { valid: false, message: `请完整填写预览区间条件：${filter.filterLabel || this.resolveFieldLabel(filter.fieldName)}` }
          }
        }
      }
      return { valid: true }
    },
    previewDimensionSelectorItems(filter) {
      return this.dimensionSelectorItems(filter)
    },
    metricPreviewValue(component) {
      return '--'
    },
    normalizeAnalysisDimensionFields(component) {
      return this.analysisDimensionItems(component).map(item => item.fieldName)
    },
    normalizeAnalysisMetricFields(component) {
      return this.analysisMetricFields(component).map(metric => metric.fieldName)
    },
    analysisDimensionSelector(component) {
      const selectorId = component?.dimensionSelectorId
      if (!selectorId) {
        return this.dimensionSelectorFilters[0] || null
      }
      return this.dimensionSelectorFilters.find(filter => filter.filterCode === selectorId || filter.uid === selectorId) || null
    },
    analysisDimensionItems(component) {
      const selector = this.analysisDimensionSelector(component)
      return selector ? this.dimensionSelectorItems(selector) : []
    },
    analysisDimensionSourceItems(component) {
      const selectorComponent = this.selectorComponentForAnalysis(component)
      return selectorComponent ? this.dimensionSelectorComponentItems(selectorComponent) : this.analysisDimensionItems(component)
    },
    analysisDimensionsForSelectorComponent(component) {
      const dimensions = []
      const seen = new Set()
      if (this.componentHasOwnDimensionFields(component)) {
        return this.dimensionSelectorItems(this.dimensionSelectorComponentCodeTarget(component))
      }
      const analysisCodes = this.selectorLinkedAnalysisCodes(component)
      analysisCodes.forEach(code => {
        const analysisComponent = this.flatComponents(this.components).find(item => item.type === 'ANALYSIS_TABLE' && item.analysisCode === code)
        this.analysisDimensionItems(analysisComponent).forEach(dimension => {
          if (!seen.has(dimension.dimensionCode)) {
            seen.add(dimension.dimensionCode)
            dimensions.push(dimension)
          }
        })
      })
      return dimensions
    },
    selectorLinkedAnalysisCodes(component) {
      if (Array.isArray(component?.analysisCodes) && component.analysisCodes.length) {
        return component.analysisCodes
      }
      return this.components
        .filter(item => item.type === 'ANALYSIS_TABLE')
        .map(item => item.analysisCode)
        .filter(Boolean)
    },
    selectedAnalysisDimensionCodes(component) {
      if (!component) {
        return []
      }
      if (component.type === 'DIMENSION_SELECTOR') {
        return this.selectedDimensionSelectorComponentCodes(component)
      }
      const selector = this.selectorComponentForAnalysis(component)
      if (selector) {
        return this.selectedAnalysisDimensionCodes(selector)
      }
      return this.analysisDimensionSourceItems(component).map(dimension => dimension.dimensionCode)
    },
    selectedAnalysisDimensions(component) {
      const dimensions = this.analysisDimensionSourceItems(component)
      const dimensionMap = new Map(dimensions.map(dimension => [dimension.dimensionCode, dimension]))
      const selectedCodes = this.selectedAnalysisDimensionCodes(component)
      if (!selectedCodes.length) {
        return dimensions
      }
      return selectedCodes.map(code => dimensionMap.get(code)).filter(Boolean)
    },
    selectorComponentForAnalysis(component) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return null
      }
      return this.flatComponents(this.components).find(item =>
        item.type === 'DIMENSION_SELECTOR' &&
        this.selectorLinkedAnalysisCodes(item).includes(component.analysisCode)
      ) || null
    },
    toggleAnalysisDimension(component, dimensionCode) {
      if (!component || component.type !== 'DIMENSION_SELECTOR' || !dimensionCode) {
        return
      }
      const allCodes = this.dimensionSelectorComponentItems(component).map(dimension => dimension.dimensionCode)
      const selected = new Set(this.selectedAnalysisDimensionCodes(component))
      if (selected.has(dimensionCode)) {
        selected.delete(dimensionCode)
      } else {
        selected.add(dimensionCode)
      }
      component.selectedDimensionCodes = allCodes.filter(code => selected.has(code))
      if (!component.selectedDimensionCodes.length && allCodes.length) {
        component.selectedDimensionCodes = [dimensionCode]
      }
    },
    setAnalysisDimensionSelection(component, dimensionCodes) {
      if (!component || component.type !== 'DIMENSION_SELECTOR') {
        return
      }
      const allCodes = this.dimensionSelectorComponentItems(component).map(dimension => dimension.dimensionCode)
      const selected = new Set(this.toDimensionCodeArray(dimensionCodes).filter(code => allCodes.includes(code)))
      component.selectedDimensionCodes = allCodes.filter(code => selected.has(code))
      if (!component.selectedDimensionCodes.length && allCodes.length) {
        component.selectedDimensionCodes = [allCodes[0]]
      }
    },
    analysisMetricFields(component) {
      const rawMetrics = Array.isArray(component?.metrics) ? component.metrics : []
      const metricItems = rawMetrics.length
        ? rawMetrics
        : [
          ...(Array.isArray(component?.metricFields) ? component.metricFields : []),
          component?.fieldName
        ].filter(Boolean).map(fieldName => ({ fieldName }))
      return metricItems
        .map((metric, index) => ({
          uid: metric.uid || `analysis_metric_${index}`,
          fieldName: metric.fieldName || '',
          index,
          metricCode: metric.metricCode || (metric.fieldName ? this.analysisMetricCode(component, metric.fieldName, index) : ''),
          label: metric.label || (metric.fieldName ? this.resolveFieldLabel(metric.fieldName) : ''),
          aggregate: metric.aggregate || metric.metricType || component?.aggregate || 'SUM',
          drillEnabled: Number(metric.drillEnabled) === 1 ? 1 : 0,
          drillDatasetCode: metric.drillDatasetCode || '',
          drillColumns: this.normalizeDrillColumns(metric.drillColumns || [])
        }))
        .filter(metric => metric.fieldName || rawMetrics.length)
    },
    analysisDimensionCode(component, fieldName, index = 0) {
      return `ad_${this.shortComponentCode(component)}_${index}_${this.safeCode(fieldName)}`
    },
    analysisMetricCode(component, fieldName, index = 0) {
      return `am_${this.shortComponentCode(component)}_${index}_${this.safeCode(fieldName)}`
    },
    analysisSortDimensionCode(index = 0) {
      return index === 0 ? 'dimension_value' : `dimension_value_${index}`
    },
    analysisSortFieldOptions(component) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return []
      }
      const dimensionOptions = this.selectedAnalysisDimensions(component).map((dimension, index) => ({
        sortCode: this.analysisSortDimensionCode(index),
        label: dimension.dimensionLabel || dimension.label || dimension.dimensionCode || `维度${index + 1}`,
        sortType: 'DIMENSION'
      }))
      const metricOptions = this.analysisMetricFields(component)
        .filter(metric => metric.fieldName)
        .map((metric, index) => ({
          sortCode: metric.metricCode || this.analysisMetricCode(component, metric.fieldName, metric.index ?? index),
          label: metric.label || this.resolveFieldLabel(metric.fieldName),
          sortType: 'METRIC'
        }))
      return [...dimensionOptions, ...metricOptions]
    },
    analysisSortLabel(component, sortCode) {
      return this.analysisSortFieldOptions(component).find(option => option.sortCode === sortCode)?.label || ''
    },
    analysisSortType(component, sortCode) {
      return this.analysisSortFieldOptions(component).find(option => option.sortCode === sortCode)?.sortType || ''
    },
    normalizeAnalysisSortOrder(order) {
      const value = String(order || '').toUpperCase()
      return value === 'DESC' || value === 'DESCENDING' ? 'DESC' : 'ASC'
    },
    normalizeAnalysisSortItems(component, source = null) {
      const options = this.analysisSortFieldOptions(component)
      const optionCodes = new Set(options.map(option => option.sortCode))
      const hasSource = Array.isArray(source)
      const hasComponentSorts = Array.isArray(component?.defaultSorts)
      const rawItems = hasSource ? source : (hasComponentSorts ? component.defaultSorts : [])
      const legacySortCode = component?.defaultSort?.sortCode
      const legacyOrder = component?.defaultSort?.order || component?.defaultSort?.sortOrder
      const items = hasSource || hasComponentSorts
        ? rawItems
        : (legacySortCode ? [{ sortCode: legacySortCode, sortOrder: legacyOrder }] : [{ sortCode: 'dimension_value', sortOrder: 'ASC' }])
      const seen = new Set()
      return items
        .map((item, index) => {
          const sortCode = item?.sortCode || ''
          if (!sortCode || seen.has(sortCode) || !optionCodes.has(sortCode)) {
            return null
          }
          seen.add(sortCode)
          return {
            uid: item.uid || `analysis_sort_${Date.now()}_${index}`,
            sortCode,
            sortOrder: this.normalizeAnalysisSortOrder(item.sortOrder || item.order),
            sortType: item.sortType || this.analysisSortType(component, sortCode)
          }
        })
        .filter(Boolean)
    },
    analysisLegacyDefaultSort(sortItems = []) {
      const first = sortItems[0] || {}
      return {
        sortCode: first.sortCode || '',
        order: this.normalizeAnalysisSortOrder(first.sortOrder || first.order)
      }
    },
    syncAnalysisSortItems(component) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return []
      }
      const sorts = this.normalizeAnalysisSortItems(component)
      component.defaultSorts = sorts
      component.defaultSort = this.analysisLegacyDefaultSort(sorts)
      return sorts
    },
    addAnalysisSortItem(component) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return
      }
      component.defaultSorts = this.normalizeAnalysisSortItems(component)
      const used = new Set(component.defaultSorts.map(item => item.sortCode).filter(Boolean))
      const option = this.analysisSortFieldOptions(component).find(item => !used.has(item.sortCode))
      if (!option) {
        ElMessage.warning('没有可添加的排序字段')
        return
      }
      component.defaultSorts.push({
        uid: `analysis_sort_${Date.now()}_${component.defaultSorts.length}`,
        sortCode: option.sortCode,
        sortOrder: 'ASC',
        sortType: option.sortType
      })
      this.syncAnalysisSortItems(component)
    },
    removeAnalysisSortItem(component, index) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return
      }
      component.defaultSorts = this.normalizeAnalysisSortItems(component)
      component.defaultSorts.splice(index, 1)
      this.syncAnalysisSortItems(component)
    },
    canMoveAnalysisSortItem(component, index, offset) {
      const sorts = Array.isArray(component?.defaultSorts) ? component.defaultSorts : []
      const targetIndex = index + offset
      return component?.type === 'ANALYSIS_TABLE' && index >= 0 && targetIndex >= 0 && targetIndex < sorts.length
    },
    moveAnalysisSortItem(component, index, offset) {
      if (!this.canMoveAnalysisSortItem(component, index, offset)) {
        return
      }
      component.defaultSorts = this.normalizeAnalysisSortItems(component)
      const targetIndex = index + offset
      const [moved] = component.defaultSorts.splice(index, 1)
      component.defaultSorts.splice(targetIndex, 0, moved)
      this.syncAnalysisSortItems(component)
    },
    isAnalysisSortFieldUsed(component, sortCode, currentIndex = -1) {
      return (component?.defaultSorts || []).some((item, index) => index !== currentIndex && item.sortCode === sortCode)
    },
    analysisDefaultDimensionLabel(component) {
      const dimension = this.analysisDimensionSourceItems(component)[0]
      return dimension ? dimension.dimensionLabel : '分析维度'
    },
    analysisSelectorPreviewText(component) {
      const count = (component.analysisCodes || []).length
      return count ? `联动 ${count} 个分析表格` : '请选择联动分析表格'
    },
    syncAnalysisTableConfig(component) {
      if (!component.dimensionSelectorId && this.dimensionSelectorFilters.length) {
        component.dimensionSelectorId = this.dimensionSelectorFilters[0].filterCode
      }
      component.metrics = this.analysisMetricFields(component).map((metric, index) => ({
        uid: metric.uid || `analysis_metric_${Date.now()}_${index}`,
        fieldName: metric.fieldName,
        metricCode: metric.metricCode || (metric.fieldName ? this.analysisMetricCode(component, metric.fieldName, index) : ''),
        label: metric.label || (metric.fieldName ? this.resolveFieldLabel(metric.fieldName) : ''),
        aggregate: metric.aggregate || metric.metricType || component.aggregate || 'SUM',
        drillEnabled: Number(metric.drillEnabled) === 1 ? 1 : 0,
        drillDatasetCode: metric.drillDatasetCode || '',
        drillColumns: this.normalizeDrillColumns(metric.drillColumns || [])
      }))
      component.metricFields = component.metrics.map(metric => metric.fieldName).filter(Boolean)
      this.syncAnalysisSortItems(component)
    },
    normalizeAnalysisTableForSave(component) {
      component.analysisCode = component.analysisCode || `analysis_${this.shortComponentCode(component)}`
      if (!component.dimensionSelectorId && this.dimensionSelectorFilters.length) {
        component.dimensionSelectorId = this.dimensionSelectorFilters[0].filterCode
      }
      const analysisDimensions = this.analysisDimensionItems(component)
      const analysisMetrics = this.analysisMetricFields(component).filter(metric => metric.fieldName)
      delete component.dimensionDrillColumns
      component.dimensionFields = []
      component.dimensionCodes = analysisDimensions.map(dimension => dimension.dimensionCode)
      component.allowedDimensionCodes = component.dimensionCodes
      component.defaultDimensionCode = component.dimensionCodes[0] || ''
      component.metrics = analysisMetrics
      component.metricFields = analysisMetrics.map(metric => metric.fieldName)
      component.metricCodes = analysisMetrics.map((metric, metricIndex) =>
        metric.metricCode || this.analysisMetricCode(component, metric.fieldName, metricIndex))
      this.syncAnalysisSortItems(component)
      delete component.topN
      component.pageSize = this.safeAnalysisPageSize(component, component.pageSize)
      component.showTotal = true
    },
    addAnalysisMetricItem(component) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return
      }
      component.metrics = this.analysisMetricFields(component)
      component.metrics.push({
        uid: `analysis_metric_${Date.now()}`,
        fieldName: '',
        metricCode: '',
        label: '',
        aggregate: component.aggregate || 'SUM',
        drillEnabled: 0,
        drillColumns: []
      })
    },
    removeAnalysisMetricItem(component, index) {
      if (!component || component.type !== 'ANALYSIS_TABLE') {
        return
      }
      component.metrics = this.analysisMetricFields(component)
      component.metrics.splice(index, 1)
      this.syncAnalysisTableConfig(component)
    },
    canMoveAnalysisMetricItem(component, index, offset) {
      const metrics = this.analysisMetricFields(component)
      const targetIndex = index + offset
      return component?.type === 'ANALYSIS_TABLE' && index >= 0 && targetIndex >= 0 && targetIndex < metrics.length
    },
    moveAnalysisMetricItem(component, index, offset) {
      if (!this.canMoveAnalysisMetricItem(component, index, offset)) {
        return
      }
      const metrics = this.analysisMetricFields(component)
      const targetIndex = index + offset
      const [moved] = metrics.splice(index, 1)
      metrics.splice(targetIndex, 0, moved)
      component.metrics = metrics
      this.syncAnalysisTableConfig(component)
      if (this.selectedId === component.id && this.selectedColumnKey === this.analysisMetricColumnKey(component, moved)) {
        const normalizedMoved = (component.metrics || []).find(metric => metric.uid === moved.uid) || component.metrics[targetIndex]
        this.selectedColumnKey = this.analysisMetricColumnKey(component, normalizedMoved)
      }
    },
    safeAnalysisPageSize(component, preferred) {
      return this.safeTablePageSize(preferred || component?.pageSize || 10)
    },
    buildDesignPayload() {
      const metrics = []
      const dimensions = []
      const columns = []
      this.syncQueryControlFiltersToLayout()
      const normalizedFilters = this.uniqueDesignFilters()
      const normalizedComponents = this.normalizePixelLayoutComponents(this.components.filter(component => component.type !== 'UNKNOWN'), null, 2).map((component, index) => {
        const normalized = { ...component }
        if (normalized.type === 'METRIC_CARD') {
          const metric = this.normalizeMetricCardItem(normalized)
          normalized.fieldName = metric.fieldName
          normalized.aggregate = metric.aggregate
          normalized.label = metric.label
          normalized.metricCode = this.metricCardCode(normalized)
          normalized.iconName = normalized.iconName || 'metric'
          delete normalized.metrics
          delete normalized.metricCodes
          delete normalized.metricGroups
          delete normalized.metricFields
          delete normalized.metricCardChartType
          delete normalized.chartType
          delete normalized.dimensionField
          delete normalized.dimensionFields
          delete normalized.dimensionCode
          delete normalized.dimensionCodes
          delete normalized.dimensionFormatPattern
        }
        if (this.isChart(normalized)) {
          normalized.metricFields = this.normalizeChartMetricFields(normalized)
          normalized.metrics = this.normalizeChartMetricItems(normalized)
          if (normalized.type === 'PIE_CHART') {
            normalized.metrics = normalized.metrics.slice(0, 1)
          }
          delete normalized.metricGroups
          normalized.fieldName = normalized.metricFields[0] || ''
          const chartDimensionCodes = this.chartDimensionCodes(normalized)
          normalized.dimensionFields = []
          normalized.dimensionField = ''
          normalized.dimensionAliases = {}
          normalized.dimensionCodes = chartDimensionCodes
          normalized.metricCodes = this.chartMetricCodes(normalized)
          normalized.dimensionCode = chartDimensionCodes[0] || ''
          normalized.metricCode = normalized.metricCodes[0] || normalized.id
        }
        if (normalized.type === 'DIMENSION_SELECTOR') {
          normalized.analysisCodes = Array.isArray(normalized.analysisCodes) ? normalized.analysisCodes : []
          normalized.style = this.normalizeDimensionSelectorDisplayStyle(normalized.style, 'BUTTON')
          this.syncDimensionSelectorComponentConfig(normalized)
          normalized.selectedDimensionCodes = Array.isArray(normalized.selectedDimensionCodes) ? normalized.selectedDimensionCodes : []
        }
        if (this.isQueryControlComponent(normalized)) {
          normalized.h = 2
          normalized.heightPx = this.safeComponentHeightPx(normalized.heightPx, this.legacyComponentHeightPx(normalized))
          normalized.w = Math.max(3, Math.min(Number(normalized.w) || 3, 12))
      }
      if (normalized.type === 'ANALYSIS_TABLE') {
          this.normalizeAnalysisTableForSave(normalized)
        }
        if (normalized.type === 'PANEL') {
          normalized.panelPurpose = this.normalizePanelPurpose(normalized)
          normalized.padding = this.safePanelPadding(normalized.padding)
          normalized.gridRowHeight = this.safePanelGridRowHeight(normalized.gridRowHeight)
          normalized.gridRowGap = this.safePanelGridGap(normalized.gridRowGap)
          normalized.gridColumnGap = this.safePanelGridGap(normalized.gridColumnGap)
          normalized.children = Array.isArray(normalized.children)
            ? normalized.children.map(child => this.normalizeComponent(child)).filter(child => child.type !== 'UNKNOWN' && child.type !== 'PANEL')
            : []
          normalized.children.forEach(child => {
            child.marginTop = 0
          })
          normalized.children.forEach(child => {
            if (child.type === 'ANALYSIS_TABLE') {
              this.normalizeAnalysisTableForSave(child)
            }
          })
          if (normalized.panelPurpose === 'QUERY_FORM') {
            normalized.children = this.normalizeQueryFormPanelChildren(normalized.children)
          }
          if (normalized.heightMode !== 'FIXED') {
            normalized.h = this.panelAutoHeight(normalized)
            normalized.heightPx = this.panelAutoHeightPx(normalized)
          }
        }
        this.syncLegacyRowFields(normalized)
        return normalized
      })
      const normalizedComponentList = this.flatComponents(normalizedComponents)
      normalizedFilters
        .filter(filter => this.isDimensionSelectorFilter(filter))
        .forEach(filter => {
          this.dimensionSelectorItems(filter).forEach((dimension, dimensionIndex) => {
            dimensions.push({
              dimensionCode: dimension.dimensionCode,
              dimensionLabel: dimension.dimensionLabel,
              fieldName: dimension.fieldName,
              dimensionType: 'FIELD',
              formatPattern: dimension.formatPattern === 'RAW' ? '' : dimension.formatPattern,
              defaultFlag: dimensions.length === 0 && dimensionIndex === 0 ? 1 : 0,
              sortNo: dimensions.length
            })
          })
        })
      normalizedComponentList.forEach((component, index) => {
        if (component.type === 'METRIC_CARD') {
          const metric = this.normalizeMetricCardItem(component)
          if (metric.fieldName) {
            metrics.push({
              metricCode: this.metricCardCode(component),
              metricLabel: metric.label || component.title,
              fieldName: metric.fieldName,
              metricType: metric.aggregate || component.aggregate || 'SUM',
              drillEnabled: 0,
              sortNo: metrics.length
            })
          }
        }
        if (this.isChart(component)) {
          const chartMetrics = this.chartMetricItems(component)
          chartMetrics.forEach((metric, metricIndex) => {
            metrics.push({
              metricCode: this.chartMetricCode(component, metric.fieldName, metricIndex),
              metricLabel: metric.label || `${component.title}-${this.resolveFieldLabel(metric.fieldName)}`,
              fieldName: metric.fieldName,
              metricType: metric.aggregate || component.aggregate || 'SUM',
              drillEnabled: 0,
              sortNo: metrics.length
            })
          })
        }
        if (component.type === 'DIMENSION_SELECTOR') {
          this.syncDimensionSelectorComponentConfig(component)
          this.dimensionSelectorComponentItems(component).forEach((dimension, dimensionIndex) => {
            dimensions.push({
              dimensionCode: dimension.dimensionCode,
              dimensionLabel: dimension.dimensionLabel,
              fieldName: dimension.fieldName,
              dimensionType: 'FIELD',
              formatPattern: dimension.formatPattern === 'RAW' ? '' : dimension.formatPattern,
              defaultFlag: dimensions.length === 0 && dimensionIndex === 0 ? 1 : 0,
              sortNo: dimensions.length
            })
          })
        }
        if (component.type === 'TABLE') {
          const tableColumns = this.uniqueTableColumns(this.normalizeTableColumns(component.columns || [], component.fields || []))
          component.columns = tableColumns
          component.pageSize = this.safeTablePageSize(component.pageSize)
          tableColumns.forEach((column, fieldIndex) => {
            columns.push({
              columnCode: column.columnCode || column.fieldName,
              columnLabel: column.columnLabel || this.resolveFieldLabel(column.fieldName),
              fieldName: column.fieldName,
              columnType: 'FIELD',
              width: column.width || 140,
              formatPattern: column.formatPattern === 'RAW' ? '' : column.formatPattern,
              sensitiveFlag: Number(column.sensitiveFlag) === 1 ? 1 : 0,
              maskPattern: Number(column.sensitiveFlag) === 1 ? (column.maskPattern || 'FULL') : '',
              visibleFlag: 1,
              sortNo: fieldIndex
            })
          })
        }
        if (component.type === 'ANALYSIS_TABLE') {
          this.analysisMetricFields(component).filter(metric => metric.fieldName).forEach((metric, metricIndex) => {
            metrics.push({
              metricCode: metric.metricCode || this.analysisMetricCode(component, metric.fieldName, metricIndex),
              metricLabel: metric.label || this.resolveFieldLabel(metric.fieldName),
              fieldName: metric.fieldName,
              metricType: metric.aggregate || component.aggregate || 'SUM',
              drillEnabled: Number(metric.drillEnabled) === 1 ? 1 : 0,
              drillDatasetCode: metric.drillDatasetCode || '',
              sortNo: metrics.length
            })
          })
        }
      })
      return {
        ...this.design,
        templateCode: this.templateCode,
        layoutConfig: JSON.stringify({
          version: 2,
          layoutVersion: 2,
          paddingTop: this.safeLayoutPadding(this.layoutPaddingTop),
          paddingBottom: this.safeLayoutPadding(this.layoutPaddingBottom),
          filterMarginTop: this.safeSectionMargin(this.filterSectionMarginTop),
          filterMarginBottom: this.safeSectionMargin(this.filterSectionMarginBottom, 14),
          resultMarginTop: this.safeSectionMargin(this.resultSectionMarginTop),
          resultMarginBottom: this.safeSectionMargin(this.resultSectionMarginBottom),
          filterPanelVisible: this.filterPanelVisible,
          resultPanelVisible: this.resultPanelVisible,
          queryPanel: this.normalizeQueryPanelConfig(this.queryPanelConfig),
          filterLayout: normalizedFilters
            .map((filter, index) => ({
              filterCode: filter.filterCode || filter.fieldName,
              fieldName: filter.fieldName,
              w: Math.max(3, Math.min(Number(filter.w) || 3, 12)),
              sortNo: index
          })),
          components: normalizedComponents
        }),
        filters: normalizedFilters
        .map((filter, index) => {
          const dimensionFilter = this.isDimensionSelectorFilter(filter)
          if (dimensionFilter) {
            this.syncDimensionSelectorConfig(filter)
          } else if (this.isOptionFilter(filter)) {
            if (this.isMultipleFilter(filter)) {
              filter.multiple = true
              filter.operatorCode = 'IN'
            }
            this.syncFilterOptionConfig(filter)
          }
          return {
            filterCode: filter.filterCode || filter.fieldName,
            filterLabel: filter.filterLabel || this.resolveFieldLabel(filter.fieldName),
            fieldName: dimensionFilter ? null : filter.fieldName,
            operatorCode: dimensionFilter ? 'EQ' : (filter.operatorCode || 'EQ'),
            componentType: filter.componentType || 'INPUT',
            requiredFlag: dimensionFilter ? 0 : (filter.requiredFlag || 0),
            multiple: !dimensionFilter && this.isOptionFilter(filter) ? this.isMultipleFilter(filter) : false,
            defaultValue: dimensionFilter ? '' : this.normalizeFilterDefaultValue(filter),
            optionsConfig: dimensionFilter ? filter.optionsConfig : (this.isOptionFilter(filter) ? (filter.optionsConfig || this.optionTextToConfig(filter.optionText, this.isMultipleFilter(filter))) : '{}'),
            sortNo: index
          }
        }),
        dimensions: this.uniqueDimensionPayloads(dimensions),
        metrics,
        columns
      }
    },
    uniqueDesignFilters() {
      const map = new Map()
      this.filters
        .filter(filter => filter.fieldName || this.isDimensionSelectorFilter(filter))
        .forEach(filter => {
          const key = filter.filterCode || filter.fieldName
          if (this.isDimensionSelectorFilter(filter)) {
            this.syncDimensionSelectorConfig(filter)
          } else if (this.isOptionFilter(filter)) {
            if (this.isMultipleFilter(filter)) {
              filter.multiple = true
              filter.operatorCode = 'IN'
            }
            this.syncFilterOptionConfig(filter)
          }
          const normalized = {
            ...filter,
            filterCode: key,
            defaultValue: this.normalizeFilterDefaultValue(filter)
          }
          if (map.has(key)) {
            const current = map.get(key)
            map.set(key, {
              ...current,
              ...normalized,
              requiredFlag: current.requiredFlag === 1 || normalized.requiredFlag === 1 ? 1 : 0,
              sortNo: current.sortNo
            })
          } else {
            map.set(key, normalized)
          }
        })
      return Array.from(map.values()).map((filter, index) => ({ ...filter, sortNo: index }))
    },
    normalizeFilterDefaultValue(filter) {
      if (!this.isDateFilter(filter)) {
        return ''
      }
      if (filter.componentType === 'DATE_RANGE') {
        return this.stringifyDateRangeDefault(this.parseDateRangeDefault(filter.defaultValue))
      }
      return this.relativeDateOptions.some(option => option.value === filter.defaultValue) ? filter.defaultValue : ''
    },
    uniqueDimensionPayloads(dimensions = []) {
      const map = new Map()
      dimensions
        .filter(dimension => dimension.dimensionCode && dimension.fieldName)
        .forEach(dimension => {
          if (!map.has(dimension.dimensionCode)) {
            map.set(dimension.dimensionCode, { ...dimension, sortNo: map.size })
          } else {
            const current = map.get(dimension.dimensionCode)
            map.set(dimension.dimensionCode, {
              ...current,
              ...dimension,
              defaultFlag: current.defaultFlag === 1 || dimension.defaultFlag === 1 ? 1 : 0,
              sortNo: current.sortNo
            })
          }
        })
      return Array.from(map.values())
    },
    uniqueTableColumns(columns = []) {
      const map = new Map()
      columns.filter(column => column.fieldName).forEach(column => {
        const key = column.columnCode || column.fieldName
        if (!map.has(key)) {
          map.set(key, { ...column, columnCode: key })
        } else {
          const current = map.get(key)
          map.set(key, {
            ...current,
            ...column,
            columnCode: key,
            sortNo: current.sortNo
          })
        }
      })
      return Array.from(map.values()).map((column, index) => ({ ...column, sortNo: index }))
    },
    resolveFieldLabel(fieldName) {
      const field = this.fields.find(item => item.fieldName === fieldName)
      return field?.fieldLabel || fieldName
    },
    async save() {
      const validation = this.validateDesign({ requireRunnable: false })
      if (!validation.valid) {
        ElMessage.warning(validation.message)
        return
      }
      this.saving = true
      try {
        this.design = this.buildDesignPayload()
        await saveTemplateDesign(this.templateCode, this.design)
        ElMessage.success('设计已保存')
      } finally {
        this.saving = false
      }
    },
    async preview() {
      const validation = this.validateDesign({ requireRunnable: true })
      if (!validation.valid) {
        ElMessage.warning(validation.message)
        return
      }
      const payload = this.buildDesignPayload()
      try {
        await saveTemplateDesign(this.templateCode, payload)
        this.design = payload
        this.pendingPreviewPayload = payload
        this.initPreviewParams()
        this.previewTableState = {}
        await this.loadDimOptionsForFilters()
        this.previewVisible = true
        await this.runPreviewWithParams()
      } catch (e) {
        ElMessage.error(e.message || '预览失败')
      }
    },
    initPreviewParams() {
      this.filters.forEach(filter => {
        const defaultValue = this.resolveFilterDefaultValue(filter)
        if (defaultValue !== undefined) {
          const key = filter.filterCode || filter.fieldName
          if (key && this.previewParams[key] === undefined) {
            this.previewParams[key] = defaultValue
          }
        }
        if (this.isOptionFilter(filter)) {
          const key = filter.filterCode || filter.fieldName
          if (!key || this.previewParams[key] !== undefined) {
            return
          }
          this.previewParams[key] = this.isMultipleFilter(filter) ? [ALL_OPTION_VALUE] : ALL_OPTION_VALUE
          return
        }
        if (filter.componentType !== 'DIMENSION_SELECTOR') {
          return
        }
        const key = filter.filterCode || filter.fieldName
        const dimensions = this.previewDimensionSelectorItems(filter).map(dimension => dimension.dimensionCode).filter(Boolean)
        if (!key || !dimensions.length) {
          return
        }
        const selected = this.toDimensionCodeArray(this.previewParams[key]).filter(code => dimensions.includes(code))
        const defaultCodes = this.dimensionSelectorDefaultCodes(filter)
        this.previewParams[key] = selected.length ? selected : (defaultCodes.length ? defaultCodes : dimensions)
      })
    },
    resolveFilterDefaultValue(filter) {
      if (!this.isDateFilter(filter) || !filter?.defaultValue) {
        return undefined
      }
      if (filter.componentType === 'DATE_RANGE') {
        const config = this.parseDateRangeDefault(filter.defaultValue)
        const start = this.resolveRelativeDate(config.start)
        const end = this.resolveRelativeDate(config.end)
        return start || end ? [start || end, end || start] : undefined
      }
      return this.resolveRelativeDate(filter.defaultValue) || undefined
    },
    resolveRelativeDate(code) {
      const normalized = String(code || '').trim().toUpperCase()
      if (!normalized) {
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
      } else if (normalized !== 'TODAY') {
        return ''
      }
      return this.formatDateOnly(date)
    },
    formatDateOnly(date) {
      const pad = value => String(value).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    },
    async runPreviewWithParams() {
      const payload = this.pendingPreviewPayload || this.buildDesignPayload()
      const validation = this.validatePreviewParams()
      if (!validation.valid) {
        ElMessage.warning(validation.message)
        return
      }
      this.previewing = true
      try {
        this.previewComponents = this.parseLayout(payload.layoutConfig)
        this.resetPreviewAnalysisDrill()
        const previewComponentList = this.flatComponents(this.previewComponents)
        const tableComponents = previewComponentList.filter(component => component.type === 'TABLE')
        this.previewDefaultPageSize = this.safeTablePageSize(this.previewDefaultPageSize)
        tableComponents.forEach(component => this.ensurePreviewTableState(component))
        this.previewChartRefs = {}
        const previousAnalysisState = this.previewAnalysisState || {}
        this.previewSummaryRows = {}
        Object.values(this.previewChartInstances || {}).forEach(chart => chart.dispose())
        this.previewChartInstances = {}
        const needsFallbackDetail = !this.previewComponents.length
        const needsDetailRows = needsFallbackDetail || tableComponents.length > 0
        const previewParams = this.buildPreviewParams()
        const baseRequest = {
          templateCode: this.templateCode,
          queryMode: needsDetailRows ? 'DETAIL' : 'AGGREGATE',
          pageNum: this.previewPageNum,
          pageSize: needsDetailRows ? this.previewDefaultPageSize : undefined,
          params: previewParams
        }
        const tasks = []
        if (needsFallbackDetail) {
          tasks.push(previewTemplateDesign(this.templateCode, baseRequest).then(res => ({ detail: true, res })))
        }
        tableComponents.forEach(component => {
          const state = this.ensurePreviewTableState(component)
          tasks.push(previewTemplateDesign(this.templateCode, {
            ...baseRequest,
            queryMode: 'DETAIL',
            componentId: component.id,
            pageNum: state.pageNum,
            pageSize: state.pageSize
          }).then(res => ({
            previewTableComponentId: component.id,
            res
          })))
        })
        previewComponentList.filter(component => this.isChart(component)).forEach(component => {
          const dimensionCodes = this.previewChartDimensionCodes(component)
          if (dimensionCodes.length) {
            tasks.push(previewTemplateDesign(this.templateCode, {
              ...baseRequest,
              queryMode: 'AGGREGATE',
              componentId: component.id,
              dimensionCode: dimensionCodes[0],
              dimensionCodes,
              pageSize: 200
            }).then(res => ({
              componentId: component.id,
              dimensionCodes,
              rows: res.data?.rows || []
            })))
          }
        })
        previewComponentList
          .filter(component => component.type === 'METRIC_CARD' && this.normalizeMetricCardItem(component).fieldName)
          .forEach(component => {
            tasks.push(previewTemplateDesign(this.templateCode, {
              ...baseRequest,
              queryMode: 'SUMMARY',
              componentId: component.id,
              pageNum: 1,
              pageSize: undefined
            }).then(res => ({
              summaryComponentId: component.id,
              row: res.data?.rows?.[0] || {}
            })))
          })
        previewComponentList
          .filter(component => component.type === 'ANALYSIS_TABLE' && component.analysisCode)
          .forEach(component => {
            const state = previousAnalysisState[component.id] || {}
            const pageSize = this.safeAnalysisPageSize(component, state.pageSize)
            const sortItems = this.normalizeAnalysisSortItems(component)
            const firstSort = sortItems[0] || this.analysisLegacyDefaultSort(sortItems)
            tasks.push(previewAnalysisTemplateDesign(this.templateCode, {
              templateCode: this.templateCode,
              analysisCode: component.analysisCode,
              componentId: component.id,
              dimensionCode: this.previewAnalysisDimensionCodes(component)[0] || '',
              dimensionCodes: this.previewAnalysisDimensionCodes(component),
              params: previewParams,
              sortItems,
              sortCode: firstSort.sortCode || 'dimension_value',
              sortOrder: firstSort.sortOrder || firstSort.order || 'ASC',
              pageNum: state.pageNum || 1,
              pageSize
            }).then(res => ({
              analysisComponentId: component.id,
              data: res.data || {}
            })))
          })
        const results = await Promise.all(tasks)
        const detailResult = results.find(result => result?.detail)
        this.previewFields = detailResult?.res?.data?.fields || []
        this.previewRows = detailResult?.res?.data?.rows || []
        this.previewTotal = detailResult?.res?.data?.total ?? this.previewRows.length
        const aggregateRows = {}
        const analysisState = {}
        const summaryRows = {}
        results.forEach(result => {
          if (result?.detail) {
            return
          }
          if (result?.previewTableComponentId) {
            this.setPreviewTableStateFromResponse(result.previewTableComponentId, result.res?.data || {})
            return
          }
          if (result?.analysisComponentId) {
            const previous = previousAnalysisState[result.analysisComponentId] || {}
            analysisState[result.analysisComponentId] = {
              ...previous,
              ...(result.data || {}),
              pageNum: result.data?.pageNum || previous.pageNum || 1,
              pageSize: result.data?.pageSize || previous.pageSize || this.safeAnalysisPageSize(this.findComponentById(result.analysisComponentId, this.previewComponents)),
              total: result.data?.total ?? result.data?.rowCount ?? previous.total ?? 0
            }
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
        this.previewAggregateRows = aggregateRows
        this.previewAnalysisState = analysisState
        this.previewSummaryRows = summaryRows
        this.previewVisible = true
        this.$nextTick(this.renderPreviewCharts)
      } catch (e) {
        ElMessage.error(e.message || '预览失败')
      } finally {
        this.previewing = false
      }
    },
    async onPreviewParamChange(filter) {
      const changedCode = filter?.filterCode || filter?.fieldName
      if (!changedCode) {
        return
      }
      if (this.isOptionFilter(filter)) {
        const value = this.previewParams[changedCode]
        if (Array.isArray(value) && value.includes(ALL_OPTION_VALUE) && value.length > 1) {
          this.previewParams[changedCode] = [ALL_OPTION_VALUE]
        }
      }
      if (filter?.componentType === 'DIMENSION_SELECTOR') {
        const selected = this.toDimensionCodeArray(this.previewParams[changedCode])
        this.components
          .filter(component => component.type === 'DIMENSION_SELECTOR')
          .forEach(component => {
            const dimensionCodes = this.analysisDimensionsForSelectorComponent(component).map(dimension => dimension.dimensionCode)
            const matched = selected.filter(code => dimensionCodes.includes(code))
            if (matched.length) {
              component.selectedDimensionCodes = matched
            }
          })
      }
      await Promise.all(this.filters
        .filter(item => this.cascadeParentCode(item) === changedCode)
        .map(item => this.loadDimOptionsForFilter(item)))
      this.resetPreviewTablePages()
      this.resetPreviewAnalysisPages()
    },
    resetPreviewTablePages() {
      Object.keys(this.previewTableState || {}).forEach(key => {
        this.previewTableState[key] = {
          ...this.previewTableState[key],
          pageNum: 1
        }
      })
      this.previewPageNum = 1
    },
    resetPreviewAnalysisPages() {
      Object.keys(this.previewAnalysisState || {}).forEach(key => {
        this.previewAnalysisState[key] = {
          ...this.previewAnalysisState[key],
          pageNum: 1
        }
      })
    },
    async changePreviewPage(component, pageNum) {
      if (component?.type === 'TABLE') {
        const state = this.ensurePreviewTableState(component)
        state.pageNum = pageNum
      } else {
        this.previewPageNum = pageNum
      }
      await this.runPreviewWithParams()
    },
    async changePreviewPageSize(component, pageSize) {
      const nextPageSize = this.safeTablePageSize(pageSize)
      if (component) {
        component.pageSize = nextPageSize
        const state = this.ensurePreviewTableState(component)
        state.pageSize = nextPageSize
        state.pageNum = 1
      }
      const source = this.findComponentById(component?.id, this.components)
      if (source) {
        source.pageSize = nextPageSize
      }
      this.previewDefaultPageSize = nextPageSize
      this.previewPageNum = 1
      await this.runPreviewWithParams()
    },
    previewNeedsDetailRows() {
      return this.flatComponents(this.previewComponents).some(component => this.previewComponentNeedsDetailRows(component))
    },
    previewComponentNeedsDetailRows(component) {
      return component?.type === 'TABLE'
    },
    async publish() {
      const validation = this.validateDesign({ requireRunnable: true })
      if (!validation.valid) {
        ElMessage.warning(validation.message)
        return
      }
      await this.save()
      this.publishing = true
      try {
        await publishTemplate(this.templateCode)
        ElMessage.success('已发布并生成知识文档')
      } finally {
        this.publishing = false
      }
    },
    validateDesign(options = {}) {
      const requireRunnable = options.requireRunnable !== false
      for (const component of this.components) {
        if (requireRunnable && component.type === 'METRIC_CARD' && !this.normalizeMetricCardItem(component).fieldName) {
          return { valid: false, message: `指标卡「${component.title}」未绑定指标字段` }
        }
        if (requireRunnable && this.isChart(component) && (!this.chartDimensionCodes(component).length || !this.normalizeChartMetricFields(component).length)) {
          return { valid: false, message: `图表「${component.title}」需要维度选择中至少一个分组字段，并绑定指标字段` }
        }
        if (requireRunnable && component.type === 'TABLE' && !(component.fields || []).length) {
          return { valid: false, message: `表格「${component.title}」至少需要一个展示字段` }
        }
        if (requireRunnable && component.type === 'ANALYSIS_TABLE') {
          if (!this.normalizeAnalysisDimensionFields(component).length) {
            return { valid: false, message: `分析表格「${component.title}」至少需要一个可选维度` }
          }
          if (!this.normalizeAnalysisMetricFields(component).length) {
            return { valid: false, message: `分析表格「${component.title}」至少需要一个指标字段` }
          }
          const rawSortCodes = (component.defaultSorts || []).map(item => item?.sortCode).filter(Boolean)
          const validSortCodes = new Set(this.analysisSortFieldOptions(component).map(option => option.sortCode))
          const invalidSortCode = rawSortCodes.find(sortCode => !validSortCodes.has(sortCode))
          if (invalidSortCode) {
            return { valid: false, message: `分析表格「${component.title}」默认排序字段不合法` }
          }
        }
      }
      const invalidDimensionSelector = this.filters.find(filter => this.isDimensionSelectorFilter(filter) && !this.normalizeDimensionSelectorConfig(filter).dimensionFields.length)
      if (invalidDimensionSelector) {
        return { valid: false, message: `维度选择「${invalidDimensionSelector.filterLabel || invalidDimensionSelector.filterCode}」至少需要选择一个分组字段` }
      }
      const invalidFilter = this.filters.find(filter => filter.fieldName && !filter.filterLabel)
      if (invalidFilter) {
        return { valid: false, message: `筛选字段「${invalidFilter.fieldName}」缺少条件名称` }
      }
      return { valid: true }
    },
    previewMetricValue(component) {
      const metric = this.normalizeMetricCardItem(component)
      if (!metric.fieldName) {
        return '--'
      }
      const summaryRow = this.previewSummaryRows[component.id] || {}
      const metricCode = component.metricCode || this.metricCardCode(component)
      if (summaryRow[metricCode] !== undefined && summaryRow[metricCode] !== null) {
        return this.formatNumber(summaryRow[metricCode])
      }
      return this.formatNumber(0)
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
    previewChartRows(component) {
      return this.chartRowsFromAggregate(component, this.previewAggregateRows[component.id] || [])
    },
    previewChartDimensionCodes(component) {
      const selector = this.dimensionSelectorFilters[0]
      const selectorKey = selector?.filterCode || selector?.fieldName
      if (selectorKey) {
        const selected = this.toDimensionCodeArray(this.previewParams[selectorKey])
        if (selected.length) {
          return component?.type === 'PIE_CHART' ? selected.slice(0, 1) : selected
        }
      }
      return this.chartDimensionCodes(component)
    },
    previewAnalysisDimensionCodes(component) {
      const selectorComponent = this.selectorComponentForAnalysis(component)
      const selectedCodes = this.selectedAnalysisDimensionCodes(selectorComponent || component)
      if (selectedCodes.length) {
        return selectedCodes
      }
      const selector = this.analysisDimensionSelector(component)
      const selectorKey = selector?.filterCode || selector?.fieldName
      if (selectorKey && this.previewParams[selectorKey]) {
        return this.toDimensionCodeArray(this.previewParams[selectorKey])
      }
      const dimensions = this.analysisDimensionSourceItems(component).map(dimension => dimension.dimensionCode).filter(Boolean)
      return dimensions.length ? dimensions : (component.defaultDimensionCode ? [component.defaultDimensionCode] : [])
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
    previewAnalysisData(component) {
      return this.previewAnalysisState[component.id] || {}
    },
    previewAnalysisTotal(component) {
      return Number(this.previewAnalysisData(component).total) || 0
    },
    previewAnalysisPageNum(component) {
      return Number(this.previewAnalysisData(component).pageNum) || 1
    },
    previewAnalysisPageSize(component) {
      return this.safeAnalysisPageSize(component, this.previewAnalysisData(component).pageSize)
    },
    async changePreviewAnalysisPage(component, pageNum) {
      const current = this.previewAnalysisData(component)
      this.previewAnalysisState[component.id] = {
        ...current,
        pageNum
      }
      await this.runPreviewWithParams()
    },
    async changePreviewAnalysisPageSize(component, pageSize) {
      const nextPageSize = this.safeTablePageSize(pageSize)
      const current = this.previewAnalysisData(component)
      this.previewAnalysisState[component.id] = {
        ...current,
        pageNum: 1,
        pageSize: nextPageSize
      }
      component.pageSize = nextPageSize
      const source = this.findComponentById(component?.id, this.components)
      if (source) {
        source.pageSize = nextPageSize
      }
      await this.runPreviewWithParams()
    },
    previewAnalysisRows(component) {
      const rows = this.previewAnalysisData(component).rows || []
      const totalRow = this.previewAnalysisTotalRow(component)
      return totalRow ? [...rows, totalRow] : rows
    },
    previewAnalysisFields(component) {
      return this.analysisResultFieldsWithDimensionLabels(
        component,
        this.previewAnalysisData(component).fields || [],
        this.previewAnalysisDimensionCodes(component)
      )
    },
    analysisDimensionFieldIndex(fieldName) {
      if (fieldName === 'dimension_value') {
        return 0
      }
      const match = String(fieldName || '').match(/^dimension_value_(\d+)$/)
      return match ? Number(match[1]) : -1
    },
    analysisDimensionForCode(component, dimensionCode, dimensionIndex = 0) {
      const sourceDimensions = this.analysisDimensionSourceItems(component)
      return sourceDimensions.find(dimension => dimension.dimensionCode === dimensionCode) ||
        sourceDimensions[dimensionIndex] ||
        this.analysisDimensionItems(component).find(dimension => dimension.dimensionCode === dimensionCode) ||
        this.analysisDimensionItems(component)[dimensionIndex] ||
        null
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
          fieldLabel: dimension?.dimensionLabel || field.fieldLabel || dimensionCode || field.fieldName,
          formatPattern: dimension?.formatPattern || field.formatPattern
        }
      })
    },
    previewVisibleAnalysisFields(component) {
      const fields = this.previewAnalysisFields(component)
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
    previewAnalysisColumnWidth(component, field) {
      const columnKey = this.previewAnalysisColumnKey(component, field)
      return this.analysisColumnWidth(component, columnKey, this.isAnalysisDimensionField(field?.fieldName) ? 160 : 120)
    },
    previewAnalysisColumnKey(component, field) {
      if (this.isAnalysisDimensionField(field?.fieldName)) {
        const match = String(field.fieldName || '').match(/^dimension_value_(\d+)$/)
        const index = match ? Number(match[1]) : 0
        const dimensionCode = this.previewAnalysisDimensionCodes(component)[index]
        return this.analysisDimensionColumnKey(dimensionCode)
      }
      const metric = this.previewAnalysisMetricByCode(component, field?.fieldName)
      return metric ? this.analysisMetricColumnKey(component, metric) : `analysis_metric:${field?.fieldName || ''}`
    },
    previewAnalysisTotalRow(component) {
      return this.previewAnalysisData(component).totalRow
    },
    isAnalysisDimensionField(fieldName) {
      return fieldName === 'dimension_value' || /^dimension_value_\d+$/.test(String(fieldName || ''))
    },
    canPreviewDrillAnalysisRow(component, row) {
      return Boolean(component?.analysisCode && row && row !== this.previewAnalysisTotalRow(component))
    },
    canPreviewDrillAnalysisCell(component, field, row) {
      if (!this.canPreviewDrillAnalysisRow(component, row) || !field?.fieldName) {
        return false
      }
      if (this.isAnalysisDimensionField(field.fieldName)) {
        return false
      }
      return this.previewAnalysisMetricDrillEnabled(component, field.fieldName)
    },
    previewAnalysisMetricDrillEnabled(component, fieldName) {
      const metric = this.previewAnalysisMetricByCode(component, fieldName)
      return Number(metric?.drillEnabled) === 1
    },
    previewAnalysisMetricByCode(component, metricCode) {
      const metrics = this.analysisMetricFields(component)
      const metricCodes = Array.isArray(component?.metricCodes) ? component.metricCodes : []
      const index = metricCodes.indexOf(metricCode)
      if (index >= 0) {
        return metrics.find(metric => metric.metricCode === metricCode || metric.fieldName === metricCode) || metrics[index]
      }
      return metrics.find(metric => metric.metricCode === metricCode || metric.fieldName === metricCode)
    },
    async openPreviewAnalysisDrillDetail(component, row, field = null) {
      if (!this.canPreviewDrillAnalysisRow(component, row)) {
        return
      }
      this.previewAnalysisDrill.visible = true
      this.previewAnalysisDrill.component = component
      this.previewAnalysisDrill.field = field ? { ...field } : null
      this.previewAnalysisDrill.row = { ...row }
      this.previewAnalysisDrill.dimensionCodes = this.previewAnalysisDimensionCodes(component)
      this.previewAnalysisDrill.pageNum = 1
      this.previewAnalysisDrill.pageSize = this.safeTablePageSize(this.previewAnalysisDrill.pageSize)
      this.previewAnalysisDrill.fields = []
      this.previewAnalysisDrill.rows = []
      this.previewAnalysisDrill.total = 0
      await this.loadPreviewAnalysisDrillDetail()
    },
    async loadPreviewAnalysisDrillDetail() {
      const component = this.previewAnalysisDrill.component
      if (!component?.analysisCode || !this.previewAnalysisDrill.row) {
        return
      }
      this.previewAnalysisDrill.loading = true
      try {
        const res = await previewAnalysisDrillDetailTemplateDesign(this.templateCode, this.buildPreviewAnalysisDrillPayload())
        const data = res.data || {}
        this.previewAnalysisDrill.fields = data.fields || []
        this.previewAnalysisDrill.rows = data.rows || []
        this.previewAnalysisDrill.pageNum = data.pageNum || this.previewAnalysisDrill.pageNum
        this.previewAnalysisDrill.pageSize = data.pageSize || this.previewAnalysisDrill.pageSize
        this.previewAnalysisDrill.total = data.total ?? this.previewAnalysisDrill.rows.length
      } finally {
        this.previewAnalysisDrill.loading = false
      }
    },
    buildPreviewAnalysisDrillPayload() {
      const component = this.previewAnalysisDrill.component
      const metric = this.previewAnalysisDrillMetric(component)
      return {
        templateCode: this.templateCode,
        analysisCode: component?.analysisCode,
        componentId: component?.id,
        detailComponentId: metric?.drillDatasetCode ? '' : this.previewAnalysisDrillDetailComponentId(component),
        drillDatasetCode: metric?.drillDatasetCode || '',
        metricCode: metric?.metricCode || this.previewAnalysisDrill.field?.fieldName || '',
        drillColumns: this.metricVisibleDrillColumns(metric),
        params: this.buildPreviewParams(),
        dimensionCodes: this.previewAnalysisDrill.dimensionCodes,
        row: this.previewAnalysisDrill.row,
        pageNum: this.previewAnalysisDrill.pageNum,
        pageSize: this.previewAnalysisDrill.pageSize
      }
    },
    previewAnalysisDrillMetric(component) {
      const fieldName = this.previewAnalysisDrill.field?.fieldName
      return fieldName ? this.previewAnalysisMetricByCode(component, fieldName) : null
    },
    previewVisibleAnalysisDrillFields() {
      const metric = this.previewAnalysisDrillMetric(this.previewAnalysisDrill.component)
      const configured = this.metricVisibleDrillColumns(metric)
      if (!configured.length) {
        return this.previewAnalysisDrill.fields
      }
      const fieldMap = new Map(this.previewAnalysisDrill.fields.map(field => [field.fieldName, field]))
      return configured
        .map(column => {
          const field = fieldMap.get(column.columnCode) || fieldMap.get(column.fieldName)
          return field ? { ...field, ...column, fieldName: column.columnCode || column.fieldName, fieldLabel: column.columnLabel || field.fieldLabel } : null
        })
        .filter(Boolean)
    },
    previewAnalysisDrillColumnWidth(field) {
      const component = this.previewAnalysisDrill.component
      const metricColumn = this.metricDrillColumn(this.previewAnalysisDrillMetric(component), field?.fieldName)
      if (metricColumn) {
        return Number(metricColumn.width) || Number(field?.width) || 140
      }
      const tableId = this.previewAnalysisDrillDetailComponentId(component)
      const table = this.findComponentById(tableId, this.previewComponents)
      const column = (table?.columns || []).find(item => item.fieldName === field?.fieldName || item.columnCode === field?.fieldName)
      return Number(column?.width) || Number(field?.width) || 140
    },
    previewAnalysisDrillColumnAlign(field) {
      const component = this.previewAnalysisDrill.component
      const metricColumn = this.metricDrillColumn(this.previewAnalysisDrillMetric(component), field?.fieldName)
      if (metricColumn) {
        return metricColumn.align || field?.align || 'left'
      }
      const tableId = this.previewAnalysisDrillDetailComponentId(component)
      const table = this.findComponentById(tableId, this.previewComponents)
      const column = (table?.columns || []).find(item => item.fieldName === field?.fieldName || item.columnCode === field?.fieldName)
      return column?.align || field?.align || 'left'
    },
    previewAnalysisDrillFormatPattern(field, value) {
      const component = this.previewAnalysisDrill.component
      const metricColumn = this.metricDrillColumn(this.previewAnalysisDrillMetric(component), field?.fieldName)
      if (metricColumn) {
        return this.resolveDrillFormatPattern(component, field, value, metricColumn.formatPattern)
      }
      const tableId = this.previewAnalysisDrillDetailComponentId(component)
      const table = this.findComponentById(tableId, this.previewComponents)
      const column = (table?.columns || []).find(item => item.fieldName === field?.fieldName || item.columnCode === field?.fieldName)
      return this.resolveDrillFormatPattern(component, field, value, column?.formatPattern)
    },
    analysisMetricDrillColumnCount(metric) {
      return this.metricVisibleDrillColumns(metric).length
    },
    async openDrillColumnConfig(component, column) {
      if (!component || !column || column.type !== 'METRIC') {
        return
      }
      const metrics = this.analysisMetricFields(component)
      const metric = metrics.find(item => this.analysisMetricColumnKey(component, item) === column.key)
      if (!metric) {
        return
      }
      this.drillColumnDialog.visible = true
      this.drillColumnDialog.componentId = component.id
      this.drillColumnDialog.columnKey = column.key
      this.drillColumnDialog.metricCode = metric.metricCode
      this.drillColumnDialog.metricLabel = metric.label || this.resolveFieldLabel(metric.fieldName)
      this.drillColumnDialog.datasetCode = metric.drillDatasetCode || component.datasetCode || this.template.datasetCode || ''
      this.drillColumnDialog.columns = this.normalizeDrillColumns(metric.drillColumns || [])
      await this.ensureDrillDatasetFieldsForMetric(component, metric)
      if (!this.drillColumnDialog.columns.length) {
        this.drillColumnDialog.columns = this.defaultDrillColumnsForMetric(component, metric)
      } else {
        this.drillColumnDialog.columns = this.mergeDrillColumnsWithDataset(component, metric, this.drillColumnDialog.columns)
      }
    },
    async ensureDrillDatasetFieldsForMetric(component, metric) {
      const datasetCode = metric?.drillDatasetCode || component?.datasetCode
      if (!datasetCode || datasetCode === this.template.datasetCode || this.componentFields[datasetCode]) {
        return
      }
      this.drillColumnDialog.loading = true
      try {
        await this.ensureComponentDatasetFields({ datasetCode })
      } finally {
        this.drillColumnDialog.loading = false
      }
    },
    resetDrillColumnsFromDataset() {
      const component = this.findComponentById(this.drillColumnDialog.componentId, this.components)
      const metric = this.analysisMetricFields(component)
        .find(item => this.analysisMetricColumnKey(component, item) === this.drillColumnDialog.columnKey)
      this.drillColumnDialog.columns = this.defaultDrillColumnsForMetric(component, metric)
    },
    saveDrillColumnConfig() {
      const component = this.findComponentById(this.drillColumnDialog.componentId, this.components)
      if (!component) {
        this.drillColumnDialog.visible = false
        return
      }
      const metrics = this.analysisMetricFields(component)
      const metric = metrics.find(item => this.analysisMetricColumnKey(component, item) === this.drillColumnDialog.columnKey)
      if (metric) {
        metric.drillColumns = this.normalizeDrillColumns(this.drillColumnDialog.columns)
        metric.drillEnabled = 1
      }
      component.metrics = metrics
      this.syncAnalysisTableConfig(component)
      this.drillColumnDialog.visible = false
    },
    defaultDrillColumnsForMetric(component, metric) {
      const fields = this.drillFieldsForMetric(component, metric)
      return fields.map((field, index) => this.normalizeDrillColumn({
        fieldName: field.fieldName,
        columnCode: field.fieldName,
        columnLabel: field.fieldLabel || field.fieldName,
        width: Number(field.width) || 140,
        align: field.align || 'left',
        formatPattern: field.formatPattern || this.inferDisplayPattern(field.fieldName, ''),
        sensitiveFlag: Number(field.sensitiveFlag) === 1 ? 1 : 0,
        maskPattern: Number(field.sensitiveFlag) === 1 ? (field.maskPattern || 'FULL') : '',
        visibleFlag: 1,
        sortNo: index
      }))
    },
    mergeDrillColumnsWithDataset(component, metric, columns) {
      const fields = this.drillFieldsForMetric(component, metric)
      const fieldMap = new Map(fields.map(field => [field.fieldName, field]))
      return this.normalizeDrillColumns(columns)
        .filter(column => !fieldMap.size || fieldMap.has(column.fieldName))
        .map((column, index) => {
          const field = fieldMap.get(column.fieldName) || {}
          return this.normalizeDrillColumn({
            ...column,
            columnLabel: column.columnLabel || field.fieldLabel || column.fieldName,
            sensitiveFlag: Number(column.sensitiveFlag) === 1 || Number(field.sensitiveFlag) === 1 ? 1 : 0,
            maskPattern: Number(column.sensitiveFlag) === 1 ? (column.maskPattern || field.maskPattern || 'FULL') : (field.maskPattern || ''),
            sortNo: index
          })
        })
    },
    drillFieldsForMetric(component, metric) {
      const datasetCode = metric?.drillDatasetCode || component?.datasetCode
      const fields = datasetCode && datasetCode !== this.template.datasetCode
        ? (this.componentFields[datasetCode] || [])
        : this.fieldsForComponent(component)
      return (fields || []).filter(field => field.visibleFlag !== 0 && !this.isSystemField(field))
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
        columnLabel: column.columnLabel || this.resolveFieldLabel(fieldName),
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
    previewAnalysisDrillDetailComponentId(component) {
      const tableComponents = this.flatComponents(this.previewComponents).filter(item => item.type === 'TABLE')
      if (!tableComponents.length) {
        return ''
      }
      const sameDataset = tableComponents.find(item =>
        (item.datasetCode || '') === (component?.datasetCode || '')
      )
      return (sameDataset || tableComponents[0]).id || ''
    },
    previewAnalysisDrillPathItems() {
      const component = this.previewAnalysisDrill.component
      const row = this.previewAnalysisDrill.row || {}
      return this.previewAnalysisDrill.dimensionCodes.map((dimensionCode, index) => {
        const fieldName = index === 0 ? 'dimension_value' : `dimension_value_${index}`
        const value = row[fieldName]
        const dimension = this.analysisDimensionForCode(component, dimensionCode, index)
        return `${this.previewAnalysisDimensionLabel(component, dimensionCode, index)}=${this.formatDisplayValue(value, dimension?.formatPattern || 'RAW')}`
      })
    },
    previewAnalysisDimensionLabel(component, dimensionCode, dimensionIndex = 0) {
      const dimension = this.analysisDimensionForCode(component, dimensionCode, dimensionIndex)
      if (dimension?.dimensionLabel) {
        return dimension.dimensionLabel
      }
      const selector = this.analysisDimensionSelector(component)
      const option = selector
        ? this.dimensionSelectorItems(selector).find(item => item.dimensionCode === dimensionCode) || this.dimensionSelectorItems(selector)[dimensionIndex]
        : null
      return option?.dimensionLabel || dimensionCode || '维度'
    },
    async changePreviewAnalysisDrillPage(pageNum) {
      this.previewAnalysisDrill.pageNum = pageNum
      await this.loadPreviewAnalysisDrillDetail()
    },
    async changePreviewAnalysisDrillPageSize(pageSize) {
      this.previewAnalysisDrill.pageSize = this.safeTablePageSize(pageSize)
      this.previewAnalysisDrill.pageNum = 1
      await this.loadPreviewAnalysisDrillDetail()
    },
    resetPreviewAnalysisDrill() {
      this.previewAnalysisDrill = {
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
    setPreviewChartRef(id) {
      return element => {
        if (element) {
          this.previewChartRefs[id] = element
        }
      }
    },
    renderPreviewCharts() {
      this.flatComponents(this.previewComponents).filter(component => this.isChart(component)).forEach(component => {
        const element = this.previewChartRefs[component.id]
        const rows = this.previewChartRows(component)
        if (!element || !this.hasChartData(rows)) {
          return
        }
        const chart = this.previewChartInstances[component.id] || echarts.init(element)
        this.previewChartInstances[component.id] = chart
        chart.setOption(this.chartOption(component, rows), true)
      })
    },
    resizePreviewCharts() {
      Object.values(this.previewChartInstances || {}).forEach(chart => chart.resize())
    },
    chartOption(component, rows) {
      const labels = rows.labels || []
      const series = rows.series || []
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
      const metricCodes = component.metricCodes?.length ? component.metricCodes : this.chartMetricCodes(component)
      const activeMetricCodes = component.type === 'PIE_CHART' ? metricCodes.slice(0, 1) : metricCodes
      const metricItems = this.chartMetricItems(component)
      const activeGroups = groups.slice(0, 1)
      const labelSet = new Set()
      activeGroups.forEach(group => {
        ;(group.rows || []).forEach(row => {
          labelSet.add(this.chartRowLabel(row, group.dimensionCodes || []))
        })
      })
      const labels = Array.from(labelSet).slice(0, 12)
      const series = []
      activeGroups.forEach(group => {
        activeMetricCodes.forEach((metricCode, metricIndex) => {
          const metricItem = metricItems[metricIndex] || {}
          const metricLabel = metricItem.label || this.resolveFieldLabel(metricItem.fieldName || metricCode)
          series.push({
            name: metricLabel,
            data: labels.map(label => {
              const row = (group.rows || []).find(item => this.chartRowLabel(item, group.dimensionCodes || []) === label)
              return this.numericValue(row?.[metricCode])
            })
          })
        })
      })
      return { labels, series }
    },
    chartMetricItems(component) {
      const metrics = this.normalizeChartMetricItems(component)
        .filter(metric => metric.fieldName)
        .map(metric => ({
          fieldName: metric.fieldName,
          aggregate: metric.aggregate || component.aggregate || 'SUM',
          label: metric.label || this.resolveFieldLabel(metric.fieldName)
        }))
      return component?.type === 'PIE_CHART' ? metrics.slice(0, 1) : metrics
    },
    chartPreviewText(component) {
      const dimensionCount = this.chartDimensionCodes(component).length
      const metricCount = this.normalizeChartMetricItems(component).filter(metric => metric.fieldName).length
      const dimensionText = dimensionCount ? `${dimensionCount} 个维度` : '未配置维度'
      const metricText = metricCount ? `${metricCount} 个指标` : '未配置指标'
      return `${dimensionText} / ${metricText}`
    },
    chartDimensionLabel(component, dimensionCode, dimensionIndex = 0) {
      const selector = this.dimensionSelectorFilters[0]
      const dimensions = selector ? this.dimensionSelectorItems(selector) : []
      const dimension = dimensions.find(item => item.dimensionCode === dimensionCode) || dimensions[dimensionIndex]
      return dimension?.dimensionLabel || dimensionCode || '维度'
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
.designer-page {
  min-height: calc(100vh - 32px);
  min-width: 0;
  max-width: 100%;
  overflow-x: clip;
}

.designer-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 16px 18px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: #fff;
}

.designer-title {
  color: var(--el-text-color-primary);
  font-size: 18px;
  font-weight: 700;
}

.designer-subtitle {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.toolbar-actions {
  display: flex;
  gap: 8px;
}

.designer-shell {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr) minmax(340px, 380px);
  gap: 14px;
  min-width: 0;
  max-width: 100%;
  margin-top: 14px;
}

.designer-panel,
.canvas-wrap {
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: #fff;
}

.designer-panel {
  padding: 14px;
}

.panel-section + .panel-section {
  margin-top: 18px;
}

.panel-title {
  margin-bottom: 10px;
  color: var(--el-text-color-primary);
  font-weight: 700;
}

.component-item,
.field-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  margin-bottom: 8px;
  padding: 8px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  cursor: grab;
}

.component-item:hover,
.field-item:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.field-list {
  max-height: 420px;
  margin-top: 10px;
  overflow: auto;
}

.filter-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}

.filter-config {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
}

.filter-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.field-item {
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.field-item small {
  color: var(--el-text-color-secondary);
}

.dim-option-code {
  float: right;
  margin-left: 12px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.canvas-wrap {
  min-width: 0;
  max-width: 100%;
  min-height: 680px;
  padding: 16px;
  background: #f7fbff;
}

.canvas-section {
  min-width: 0;
  max-width: 100%;
  padding: 14px;
  border: 1px dashed #bfd9ef;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.72);
}

.canvas-section + .canvas-section {
  margin-top: 14px;
}

.canvas-section--background-removed {
  padding: 0;
  border: 0;
  background: transparent;
}

.filter-canvas.canvas-section--background-removed {
  min-height: 0;
  pointer-events: none;
}

.filter-canvas.canvas-section--background-removed .filter-canvas-grid {
  pointer-events: auto;
}

.result-canvas {
  overflow-x: hidden;
}

.canvas-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.canvas-section-head strong {
  display: block;
  color: #17324d;
  font-size: 14px;
}

.canvas-section-head span {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.layout-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.layout-actions :deep(.el-input-number) {
  width: 92px;
}

.filter-canvas-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 10px;
}

.filter-canvas-item {
  position: relative;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: #fff;
  cursor: grab;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}

.filter-canvas-item:active {
  cursor: grabbing;
}

.filter-canvas-item.active {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.16);
}

.filter-canvas-item.dragging {
  opacity: 0.55;
}

.filter-canvas-item.drag-over {
  border-color: var(--el-color-warning);
  box-shadow: 0 0 0 2px rgba(230, 162, 60, 0.22);
}

.filter-label {
  display: flex;
  align-items: center;
  gap: 4px;
  padding-right: 24px;
  color: var(--el-text-color-primary);
  font-weight: 600;
}

.filter-label span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter-label em {
  color: var(--el-color-danger);
  font-style: normal;
}

.filter-delete-btn {
  position: absolute;
  top: 6px;
  right: 8px;
  width: 22px;
  height: 22px;
  min-height: 22px;
  padding: 0;
}

.filter-control-preview {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  margin-top: 8px;
  padding: 0 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-extra-light);
  font-size: 12px;
}

.query-control-preview {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  justify-content: center;
}

.query-control-preview-label {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin-bottom: 8px;
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 700;
}

.query-control-preview-label span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.query-control-preview-label em {
  color: var(--el-color-danger);
  font-style: normal;
}

.query-control-preview-box {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  min-width: 0;
  padding: 0 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  color: var(--el-text-color-secondary);
  background: var(--el-fill-color-extra-light);
  font-size: 12px;
}

.query-control-preview-box span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.query-control-preview--real {
  justify-content: center;
}

.query-control-preview--real :deep(.el-select),
.query-control-preview--real :deep(.el-input),
.query-control-preview--real :deep(.el-date-editor),
.query-control-preview--real :deep(.el-tree-select) {
  width: 100%;
}

.query-control-preview--real :deep(.el-input__wrapper),
.query-control-preview--real :deep(.el-select__wrapper) {
  min-height: 34px;
  border-radius: 5px;
  box-shadow: 0 0 0 1px #d9e5f4 inset;
}

.query-control-preview--real :deep(.el-range-editor.el-input__wrapper) {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  height: 34px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 34px;
  padding: 0 6px;
}

.query-control-preview--real :deep(.query-date-range-picker.el-date-editor),
.preview-param-grid :deep(.query-date-range-picker.el-date-editor) {
  --el-date-editor-daterange-width: 100%;
  --el-date-editor-datetimerange-width: 100%;
  width: 100% !important;
  max-width: 100%;
  min-width: 0 !important;
}

.query-control-preview--real :deep(.query-date-range-picker.el-range-editor.el-input__wrapper),
.preview-param-grid :deep(.query-date-range-picker.el-range-editor.el-input__wrapper) {
  display: flex;
  box-sizing: border-box;
  height: 34px !important;
  min-height: 34px !important;
  align-items: center;
  padding: 0 8px;
  line-height: 34px;
}

.query-control-preview--real :deep(.query-date-range-picker .el-range-input),
.preview-param-grid :deep(.query-date-range-picker .el-range-input) {
  width: 0 !important;
  height: 32px;
  min-width: 0;
  flex: 1 1 0;
  line-height: 32px;
}

.query-control-preview--real :deep(.query-date-range-picker .el-range-separator),
.preview-param-grid :deep(.query-date-range-picker .el-range-separator) {
  height: 32px;
  min-width: 18px;
  flex: 0 0 18px;
  padding: 0 2px;
  line-height: 32px;
  text-align: center;
}

.query-control-preview--real :deep(.el-range-editor .el-range-input) {
  width: 0;
  min-width: 0;
  flex: 1 1 0;
  font-size: 12px;
}

.query-control-preview--real :deep(.el-range-editor .el-range-separator) {
  flex: 0 0 auto;
  min-width: 18px;
  padding: 0 2px;
  font-size: 12px;
}

.query-control-preview--real :deep(.el-range-editor .el-range__icon),
.query-control-preview--real :deep(.el-range-editor .el-range__close-icon) {
  flex: 0 0 auto;
  width: 14px;
  margin-right: 2px;
  font-size: 12px;
}

.query-control-preview--real :deep(.el-range-editor .el-range__close-icon) {
  margin-left: 2px;
  margin-right: 0;
}

.query-control-preview--real :deep(.el-checkbox-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.analysis-preview :deep(.el-checkbox-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.analysis-preview :deep(.el-select) {
  width: 100%;
}

.query-control-preview--real :deep(.el-checkbox-button__inner) {
  border-radius: 4px;
}

.empty-filter-canvas {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 92px;
  color: var(--el-text-color-secondary);
}

.canvas-grid {
  display: grid;
  box-sizing: border-box;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: 1px;
  grid-auto-flow: row;
  gap: 0 12px;
  min-width: 0;
  max-width: 100%;
  min-height: 220px;
}

.canvas-grid > .empty-canvas {
  grid-column: 1 / -1;
}

.empty-canvas,
.empty-props {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  color: var(--el-text-color-secondary);
}

.canvas-component {
  display: flex;
  box-sizing: border-box;
  min-width: 0;
  flex-direction: column;
  position: relative;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background: #fff;
  cursor: grab;
  overflow: hidden;
}

.canvas-component:active {
  cursor: grabbing;
}

.canvas-component.active {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.16);
}

.canvas-component.dragging {
  opacity: 0.55;
}

.canvas-component.drag-over {
  border-color: var(--el-color-warning);
  box-shadow: 0 0 0 2px rgba(230, 162, 60, 0.22);
}

.canvas-component--button {
  border-color: transparent;
  background: transparent;
  overflow: visible;
}

.canvas-component--button.active {
  border-color: var(--el-color-primary);
  background: rgba(64, 158, 255, 0.04);
}

.canvas-component--button .component-body {
  padding: 0;
}

.canvas-component--query-control {
  border-color: transparent;
  background: transparent;
  overflow: visible;
}

.canvas-component--query-control.active {
  border-color: var(--el-color-primary);
  background: rgba(64, 158, 255, 0.04);
}

.canvas-component--query-control .component-body {
  padding: 0;
}

.component-floating-delete {
  position: absolute;
  top: -8px;
  right: -8px;
  z-index: 5;
  width: 22px;
  height: 22px;
  min-height: 22px;
  padding: 0;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 2px 8px rgba(31, 57, 88, 0.08);
}

.component-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 10px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  font-weight: 600;
}

.component-head > span {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.component-head .el-button {
  margin-left: auto;
}

.component-head-icon {
  flex: 0 0 auto;
  color: #1f6dff;
}

.component-body {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  padding: 12px;
}

.table-preview-scroll {
  flex: 1;
  min-height: 0;
  overflow-x: auto;
  overflow-y: auto;
}

.metric-preview {
  display: flex;
  min-height: 100%;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
}

.metric-preview-main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.metric-card-icon {
  display: flex;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #eaf3ff;
  color: #1f6dff;
  font-size: 20px;
}

.metric-preview span {
  display: block;
  color: var(--el-color-primary);
  font-size: 28px;
  font-weight: 800;
}

.metric-preview small,
.hint {
  color: var(--el-text-color-secondary);
}

.panel-workspace {
  display: grid;
  box-sizing: border-box;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: 1px;
  gap: 0 8px;
  min-height: 100%;
  border: 1px dashed #9fcbff;
  border-radius: 8px;
  background: #f8fbff;
  overflow: visible;
}

.panel-workspace--emphasis {
  border-color: #9fcbff;
  background: #f5f9ff;
}

.panel-workspace--divider {
  border-style: dashed;
}

.panel-workspace--query-form {
  grid-auto-rows: 1px;
  gap: 0 14px;
  background: #f8fbff;
}

.panel-workspace-empty {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
  color: #7b8da4;
  font-size: 12px;
}

.panel-child-component {
  display: flex;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  position: relative;
  border: 1px solid #d8e7fb;
  border-radius: 8px;
  background: #fff;
  overflow: hidden;
}

.panel-child-component.active {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.16);
}

.panel-child-component.dragging {
  opacity: 0.55;
}

.panel-child-component.drag-over {
  border-color: var(--el-color-warning);
  box-shadow: 0 0 0 2px rgba(230, 162, 60, 0.18);
}

.panel-child-component--button {
  border-color: transparent;
  background: transparent;
  overflow: visible;
}

.panel-child-component--button.active {
  border-color: var(--el-color-primary);
  background: rgba(64, 158, 255, 0.04);
}

.panel-child-component--button .panel-child-body {
  padding: 0;
}

.panel-child-component--query-control {
  border-color: transparent;
  background: transparent;
  overflow: visible;
}

.panel-child-component--query-control.active {
  border-color: var(--el-color-primary);
  background: rgba(64, 158, 255, 0.04);
}

.panel-child-component--query-control .panel-child-body {
  padding: 0;
}

.panel-child-component--query-form-item,
.panel-child-component--query-form-action {
  border: 0;
  background: transparent;
  box-shadow: none;
}

.panel-child-component--query-form-item.active,
.panel-child-component--query-form-action.active {
  outline: 1px solid var(--el-color-primary);
  outline-offset: 0;
  background: rgba(64, 158, 255, 0.04);
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.14);
}

.panel-child-component--query-form-item .query-control-preview {
  justify-content: flex-start;
  height: 100%;
}

.panel-child-component--query-form-item .query-control-preview-label {
  flex: 0 0 18px;
  height: 18px;
  margin-bottom: 6px;
  line-height: 18px;
}

.panel-child-component--query-form-item .query-control-preview--real :deep(.el-select),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-input),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-date-editor),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-tree-select) {
  flex: 0 0 34px;
}

.panel-child-component--query-control .query-control-preview,
.panel-child-component--query-form-item .query-control-preview {
  width: 100%;
  min-width: 0;
}

.panel-child-component--query-control .query-control-preview--real :deep(.el-select),
.panel-child-component--query-control .query-control-preview--real :deep(.el-input),
.panel-child-component--query-control .query-control-preview--real :deep(.el-date-editor),
.panel-child-component--query-control .query-control-preview--real :deep(.el-tree-select),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-select),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-input),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-date-editor),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-tree-select) {
  width: 100% !important;
  max-width: 100%;
  min-width: 0 !important;
  align-self: stretch;
}

.panel-child-component--query-form-item .query-control-preview--real :deep(.el-input__wrapper),
.panel-child-component--query-form-item .query-control-preview--real :deep(.el-select__wrapper) {
  box-sizing: border-box;
  width: 100%;
  height: 34px;
  max-height: 34px;
  min-height: 34px;
  overflow: hidden;
}

.panel-child-component--query-form-item .query-control-preview--real :deep(.el-select__selection) {
  min-width: 0;
  flex-wrap: nowrap;
  overflow: hidden;
}

.panel-child-component--query-form-item .query-control-preview--real :deep(.el-select__selected-item) {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-child-component--query-form-item .query-control-preview--real :deep(.el-checkbox-group) {
  min-width: 0;
  max-height: 34px;
  align-items: center;
  overflow: hidden;
}

.panel-child-component--query-control .query-control-preview--real :deep(.query-date-range-picker.el-date-editor),
.panel-child-component--query-form-item .query-control-preview--real :deep(.query-date-range-picker.el-date-editor) {
  --el-date-editor-daterange-width: 100%;
  --el-date-editor-datetimerange-width: 100%;
  width: 100% !important;
  max-width: 100%;
  min-width: 0 !important;
  align-self: stretch;
}

.panel-child-component--query-control .query-control-preview--real :deep(.query-date-range-picker.el-range-editor.el-input__wrapper),
.panel-child-component--query-form-item .query-control-preview--real :deep(.query-date-range-picker.el-range-editor.el-input__wrapper) {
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

.panel-child-component--query-control .query-control-preview--real :deep(.query-date-range-picker .el-range-input),
.panel-child-component--query-form-item .query-control-preview--real :deep(.query-date-range-picker .el-range-input) {
  width: 0 !important;
  height: 32px;
  min-width: 0;
  flex: 1 1 0;
  line-height: 32px;
}

.panel-child-component--query-control .query-control-preview--real :deep(.query-date-range-picker .el-range-separator),
.panel-child-component--query-form-item .query-control-preview--real :deep(.query-date-range-picker .el-range-separator) {
  height: 32px;
  min-width: 18px;
  flex: 0 0 18px;
  padding: 0 2px;
  line-height: 32px;
  text-align: center;
}

.panel-child-component--query-form-action .button-component-preview {
  box-sizing: border-box;
  min-height: 0;
  align-items: center;
  padding-top: 24px;
}

.panel-child-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 30px;
  padding: 0 8px;
  border-bottom: 1px solid #e6eef8;
  color: #17324d;
  font-size: 12px;
  font-weight: 700;
}

.panel-child-head span {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-child-body {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  padding: 8px;
}

.button-component-preview {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 40px;
  align-items: center;
  padding: 0;
}

.button-component-preview :deep(.el-button) {
  max-width: 100%;
}

.button-component-preview :deep(.el-button span) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.query-filters-preview {
  min-width: 0;
}

.query-filters-preview-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 8px;
}

.query-filter-preview-item {
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid #d8e7fb;
  border-radius: 7px;
  background: #fff;
}

.query-filter-preview-item span,
.query-filter-preview-item small {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.query-filter-preview-item span {
  color: #17324d;
  font-size: 12px;
  font-weight: 700;
}

.query-filter-preview-item small {
  margin-top: 4px;
  color: #7b8da4;
  font-size: 11px;
}


.metric-icon-current {
  display: inline-flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 0 10px;
  border: 1px solid #d8e7fb;
  border-radius: 6px;
  background: #fff;
  color: #17324d;
  cursor: pointer;
}

.metric-icon-current .el-icon {
  flex: 0 0 auto;
  color: #1f6dff;
  font-size: 17px;
}

.metric-icon-current span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-icon-library {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.metric-icon-grid {
  display: grid;
  max-height: 320px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  overflow: auto;
  padding-right: 2px;
}

.metric-icon-option {
  display: flex;
  min-width: 0;
  min-height: 58px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 1px solid #d8e7fb;
  border-radius: 6px;
  background: #fff;
  color: #5f7185;
  cursor: pointer;
}

.metric-icon-option .el-icon {
  color: #1f6dff;
  font-size: 18px;
}

.metric-icon-option span {
  max-width: 100%;
  overflow: hidden;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-icon-option:hover,
.metric-icon-option.active {
  border-color: #1f6dff;
  background: #f2f7ff;
  color: #1f6dff;
}


.table-preview {
  display: flex;
  width: 100%;
  max-width: 100%;
  min-height: 0;
  flex: 1;
  align-items: flex-start;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 6px;
}

.designer-table-preview {
  display: flex;
  width: 100%;
  min-width: max-content;
  min-height: 44px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  overflow: visible;
}

.analysis-table-preview .designer-table-th {
  min-width: 112px;
}

.designer-table-th {
  flex: 0 0 auto;
  padding: 10px 8px;
  border-right: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-light);
  color: var(--el-text-color-primary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: grab;
  user-select: none;
}

.designer-table-th:active {
  cursor: grabbing;
}

.designer-table-th.active {
  background: #e8f5ff;
  color: var(--el-color-primary);
  box-shadow: inset 0 -2px 0 var(--el-color-primary);
}

.designer-table-th.dragging {
  opacity: 0.45;
}

.designer-table-th.drag-over {
  background: #fff7e6;
  box-shadow: inset 3px 0 0 var(--el-color-warning);
}

.table-prop-group {
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
}

.table-prop-group + .table-prop-group {
  margin-top: 12px;
}

.chart-prop-group {
  margin-bottom: 12px;
}

.chart-alias-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: -6px 0 12px;
}

.chart-alias-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: #fff;
}

.chart-alias-row span {
  overflow: hidden;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dimension-selector-alias-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: -6px 0 12px 86px;
}

.dimension-selector-config-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: #fff;
}

.dimension-selector-config-row span {
  overflow: hidden;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chart-config-tip {
  margin: -4px 0 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.table-prop-group-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 700;
}

.table-prop-group-title small {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 400;
}

.table-prop-group :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}

.metric-group-card {
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: #fff;
}

.metric-group-card + .metric-group-card {
  margin-top: 10px;
}

.metric-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  color: var(--el-text-color-primary);
}

.metric-item-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.metric-item-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--el-text-color-regular);
  font-size: 12px;
  font-weight: 600;
}

.metric-item-row {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: #fff;
}

.metric-item-row :deep(.el-form-item) {
  margin-bottom: 0;
}

.metric-item-head {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}

.metric-item-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  justify-content: flex-end;
}

.dimension-field-row {
  position: relative;
  z-index: 0;
}

.dimension-field-actions {
  position: relative;
  z-index: 2;
  flex-wrap: nowrap;
  white-space: nowrap;
  pointer-events: auto;
}

.dimension-field-actions :deep(.el-button) {
  min-width: 28px;
  min-height: 24px;
  padding: 0;
  line-height: 24px;
}

.metric-item-head strong {
  overflow: hidden;
  color: var(--el-text-color-primary);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-item-index {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 700;
}

.table-field-picker,
.selected-column-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.selected-column-panel {
  margin-top: 14px;
}

.picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--el-text-color-primary);
  font-size: 12px;
  font-weight: 700;
}

.picker-head small {
  color: var(--el-text-color-secondary);
  font-weight: 400;
}

.available-field-list {
  display: flex;
  max-height: 188px;
  flex-direction: column;
  gap: 6px;
  overflow: auto;
}

.available-field-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 3px 8px;
  min-height: 40px;
  align-items: center;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: #fff;
  color: var(--el-text-color-primary);
  cursor: pointer;
  padding: 7px 9px;
  text-align: left;
}

.available-field-item:hover {
  border-color: var(--el-color-primary);
  background: #f5fbff;
}

.available-field-item span,
.selected-column-item strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.available-field-item small {
  overflow: hidden;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  grid-column: 1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.available-field-item em {
  color: var(--el-color-primary);
  font-size: 12px;
  font-style: normal;
  grid-column: 2;
  grid-row: 1 / span 2;
  place-self: center end;
}

.empty-field-tip {
  display: flex;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--el-border-color-light);
  border-radius: 6px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.selected-column-list {
  display: flex;
  width: 100%;
  max-height: 260px;
  flex-direction: column;
  gap: 8px;
  overflow: auto;
}

.selected-column-item {
  display: grid;
  width: 100%;
  min-height: 58px;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  gap: 4px 8px;
  align-items: center;
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  background: #fff;
  color: var(--el-text-color-primary);
  cursor: default;
  padding: 8px 9px;
  text-align: left;
}

.selected-column-item b {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 600;
  grid-row: 1 / span 2;
}

.selected-column-item > span {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.selected-column-item.active {
  border-color: var(--el-color-primary);
  background: #f0f8ff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.12);
}

.selected-column-item.active b {
  background: var(--el-color-primary);
  color: #fff;
}

.selected-column-item small {
  color: var(--el-text-color-secondary);
  display: block;
  max-width: 100%;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.column-list-actions {
  display: grid;
  gap: 4px;
  grid-column: 3;
  grid-row: 1 / span 2;
  justify-items: end;
  line-height: 1;
}

.column-list-actions em {
  color: var(--el-color-primary);
  cursor: pointer;
  font-size: 12px;
  font-style: normal;
}

.column-list-actions em:hover {
  text-decoration: underline;
}

.column-list-actions .danger {
  color: var(--el-color-danger);
}

.column-action-row {
  display: flex;
  width: 100%;
  flex-wrap: wrap;
  gap: 8px;
}

.table-column-config {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 92px 74px 40px 40px;
  gap: 6px;
  margin-bottom: 8px;
}

.preview-param-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 10px 14px;
}

.preview-param-grid :deep(.el-form-item) {
  min-width: 0;
}

.preview-param-grid :deep(.el-select),
.preview-param-grid :deep(.el-input),
.preview-param-grid :deep(.el-date-editor) {
  width: 100%;
}

.preview-param-grid :deep(.el-range-editor.el-input__wrapper) {
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  height: 34px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 34px;
  padding: 0 6px;
}

.preview-param-grid :deep(.el-range-editor .el-range-input) {
  width: 0;
  min-width: 0;
  flex: 1 1 0;
  font-size: 12px;
}

.preview-param-grid :deep(.el-range-editor .el-range-separator) {
  flex: 0 0 auto;
  min-width: 18px;
  padding: 0 2px;
  font-size: 12px;
}

.preview-param-grid :deep(.el-range-editor .el-range__icon),
.preview-param-grid :deep(.el-range-editor .el-range__close-icon) {
  flex: 0 0 auto;
  width: 14px;
}

.report-preview-dialog :deep(.el-dialog__body) {
  max-height: calc(100vh - 150px);
  overflow: auto;
  padding: 10px 14px 16px;
  background:
    radial-gradient(circle at 14% 0%, rgba(44, 123, 229, 0.10), transparent 26%),
    linear-gradient(180deg, #f4f9ff 0%, #eef6ff 100%);
}

.report-preview-dialog :deep(.el-dialog__header) {
  margin-right: 0;
  padding: 0;
}

.report-preview-dialog :deep(.el-dialog__headerbtn) {
  top: 14px;
  right: 14px;
}

.report-preview-dialog :deep(.el-dialog) {
  border-radius: 8px;
  overflow: hidden;
  background: #f4f9ff;
}

.preview-dialog-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  border-bottom: 1px solid #d8e7fb;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 8px 22px rgba(43, 92, 151, 0.08);
}

.preview-dialog-brand {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 14px;
}

.preview-dialog-icon {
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

.preview-dialog-brand h2 {
  margin: 0;
  color: #10233f;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0;
}

.preview-dialog-brand p {
  margin: 4px 0 0;
  color: #68809d;
  font-size: 13px;
}

.preview-dialog-actions {
  display: flex;
  flex: 0 0 auto;
  padding-right: 32px;
}

.preview-dialog-actions :deep(.el-button) {
  height: 36px;
  padding: 0 16px;
  border-color: #d7e4f5;
  border-radius: 6px;
  color: #17324d;
  font-weight: 700;
}

.preview-query-panel {
  margin: 0 0 10px;
  padding: 16px 18px 14px;
  border: 1px solid #d8e7fb;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 8px 22px rgba(43, 92, 151, 0.08);
}

.preview-query-panel__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  color: #10233f;
  font-size: 15px;
  font-weight: 800;
}

.preview-query-panel__title .el-icon {
  color: #1f6dff;
}

.preview-param-grid :deep(.el-input__wrapper),
.preview-param-grid :deep(.el-select__wrapper) {
  min-height: 34px;
  border-radius: 5px;
  box-shadow: 0 0 0 1px #d9e5f4 inset;
}

.preview-param-grid :deep(.el-form-item__label) {
  color: #10233f;
  font-size: 13px;
  font-weight: 700;
}

.preview-query-form :deep(.el-form-item) {
  margin-bottom: 0;
}

.preview-query-form {
  margin: 0;
}

.preview-query-empty {
  color: #94a3b8;
  font-size: 13px;
}

.preview-grid {
  display: grid;
  box-sizing: border-box;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-auto-rows: 1px;
  grid-auto-flow: row;
  align-items: start;
  gap: 0 10px;
  padding: 0;
}

.preview-widget {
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

.preview-widget .component-head {
  flex: 0 0 auto;
  margin-bottom: 12px;
  border-bottom: 0;
  background: transparent;
  color: #10233f;
  font-weight: 800;
}

.preview-widget .component-head span::before {
  display: inline-block;
  width: 16px;
  height: 16px;
  margin-right: 8px;
  border-radius: 4px;
  background: linear-gradient(135deg, #4ea1ff, #1f6dff);
  vertical-align: -3px;
  content: "";
}

.preview-widget .component-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0;
}

.preview-widget-PANEL {
  padding: 0;
}

.preview-widget-PANEL .component-head {
  min-height: 38px;
  margin-bottom: 0;
  padding: 0 10px;
  border-bottom: 1px solid #e6eef8;
  font-weight: 700;
}

.preview-widget-PANEL .component-body {
  padding: 12px;
}

.preview-metric-card {
  display: flex;
  min-height: 74px;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  border-radius: 8px;
  background: linear-gradient(135deg, #f7fbff, #ffffff);
  padding: 10px 16px;
  overflow: hidden;
}

.preview-metric-card-main {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.preview-metric-card-text {
  min-width: 0;
}

.preview-metric-card strong {
  display: block;
  min-width: 0;
  overflow: hidden;
  color: #1f6dff;
  font-size: 26px;
  line-height: 1.15;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-metric-card span {
  display: block;
  min-width: 0;
  margin-top: 0;
  overflow: hidden;
  color: #5f7185;
  text-overflow: ellipsis;
  white-space: nowrap;
}


.preview-chart {
  width: 100%;
}

.preview-chart-wrap {
  width: 100%;
}

.preview-table-scroll {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 100%;
  min-height: 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding-bottom: 8px;
}

.preview-detail-table-scroll {
  flex: 0 0 auto;
  overflow-y: hidden;
  padding-bottom: 0;
}

.preview-analysis-table-scroll {
  flex: 0 0 auto;
  overflow-y: hidden;
  padding-bottom: 0;
}

.preview-table-scroll > .wide-data-table {
  flex: 1 1 auto;
  min-height: 0;
}

.preview-table-scroll > .wide-data-table :deep(.el-table__inner-wrapper),
.preview-table-scroll > .wide-data-table :deep(.el-table__body-wrapper) {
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

.preview-pagination {
  display: flex;
  flex: 0 0 auto;
  justify-content: flex-end;
  margin-top: 12px;
}

.inline-count-tip {
  margin-left: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.drill-column-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.drill-column-toolbar strong,
.drill-column-toolbar span {
  display: block;
}

.drill-column-toolbar span {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.drill-column-config-table :deep(.el-input-number) {
  width: 100%;
}

.drill-column-tip {
  margin-top: 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.table-view-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 6px;
}

.table-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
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

.chart-preview,
.text-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-color-secondary);
  gap: 8px;
}

.analysis-preview {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
  min-height: 72px;
  padding: 10px 12px;
  border: 1px dashed #c9dff2;
  border-radius: 6px;
  color: #5f7185;
  background: #f7fbff;
}

.analysis-preview-title {
  color: #17324d;
  font-size: 12px;
  font-weight: 700;
}

.analysis-dimension-choice-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.analysis-dimension-choice {
  min-height: 28px;
  padding: 0 10px;
  border: 1px solid #cfe0f5;
  border-radius: 5px;
  background: #fff;
  color: #31506f;
  cursor: pointer;
  font-size: 12px;
}

.analysis-dimension-choice.active {
  border-color: #1f6dff;
  background: #1f6dff;
  color: #fff;
}
</style>



