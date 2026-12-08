import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { Spacing, BorderRadius, Shadows, Typography } from '@/constants/Theme';

export interface DropdownItem {
  id: string;
  label: string;
  sublabel?: string;
  badge?: string;
}

interface DropdownSelectProps {
  label: string;
  required?: boolean;
  value: string;
  onSelect: (val: string) => void;
  options: (string | DropdownItem)[];
  placeholder?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  searchable?: boolean;
  searchPlaceholder?: string;
  allowCustomInput?: boolean;
  customInputPlaceholder?: string;
  notInListLabel?: string;
  onAddCustomOption?: (val: string) => void;
  error?: string;
  helperText?: string;
}

export function DropdownSelect({
  label,
  required = false,
  value,
  onSelect,
  options,
  placeholder = 'Select option...',
  icon = 'chevron-down-outline',
  searchable = false,
  searchPlaceholder = 'Search options...',
  allowCustomInput = false,
  customInputPlaceholder = 'Enter custom city name...',
  notInListLabel = '➕ Not in the list? (Add custom city)',
  onAddCustomOption,
  error,
  helperText,
}: DropdownSelectProps) {
  const { colors, isDark, typography } = useTheme();

  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCustomSelected, setIsCustomSelected] = useState(false);
  const [customText, setCustomText] = useState('');
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [newCustomInput, setNewCustomInput] = useState('');

  // Standardize options into DropdownItem format
  const normalizedOptions: DropdownItem[] = useMemo(() => {
    const list: DropdownItem[] = options.map((opt, index) => {
      if (typeof opt === 'string') {
        return {
          id: `opt-${index}-${opt}`,
          label: opt,
        };
      }
      return opt;
    });

    if (allowCustomInput) {
      const hasNotInList = list.some(
        (item) =>
          item.label.toLowerCase().includes('not in the list') ||
          item.label.toLowerCase().includes('not in list') ||
          item.id === 'not_in_list'
      );
      if (!hasNotInList) {
        list.push({
          id: 'not_in_list',
          label: notInListLabel,
          sublabel: 'Add and select a custom city',
          badge: 'Custom',
        });
      }
    }

    return list;
  }, [options, allowCustomInput, notInListLabel]);

  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return normalizedOptions;
    const q = searchQuery.toLowerCase().trim();
    return normalizedOptions.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.sublabel && item.sublabel.toLowerCase().includes(q)) ||
        (item.badge && item.badge.toLowerCase().includes(q)) ||
        item.id === 'not_in_list' // always keep Not in list visible in search
    );
  }, [normalizedOptions, searchQuery]);

  const isNotInListOption = (item: DropdownItem) => {
    return (
      item.id === 'not_in_list' ||
      item.label.toLowerCase().includes('not in the list') ||
      item.label.toLowerCase().includes('not in list')
    );
  };

  const handleSelectItem = (item: DropdownItem) => {
    if (allowCustomInput && isNotInListOption(item)) {
      setIsAddingCustom(true);
      setNewCustomInput(searchQuery.trim());
      return;
    }

    setIsCustomSelected(false);
    setIsAddingCustom(false);
    onSelect(item.label);
    setModalVisible(false);
    setSearchQuery('');
  };

  const handleConfirmCustomAdd = (manualCity?: string) => {
    const target = (manualCity !== undefined ? manualCity : newCustomInput).trim();
    if (!target) return;

    if (onAddCustomOption) {
      onAddCustomOption(target);
    }
    onSelect(target);
    setIsAddingCustom(false);
    setNewCustomInput('');
    setModalVisible(false);
    setSearchQuery('');
  };

  const handleCustomTextChange = (text: string) => {
    setCustomText(text);
    onSelect(text);
  };

  const displayLabel = value || placeholder;
  const isSelected = Boolean(value);

  const modalBackgroundColor = isDark ? '#1E293B' : '#FFFFFF';
  const modalOverlayColor = isDark ? 'rgba(0, 0, 0, 0.7)' : 'rgba(15, 23, 42, 0.55)';
  const searchBackgroundColor = isDark ? '#1E293B' : colors.background;
  const inputBackgroundColor = isDark ? '#1E293B' : colors.inputBackground;
  const optionActiveBackgroundColor = isDark ? '#1E3A5F' : '#EFF6FF';

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, typography.labelMedium, { color: colors.text }]}>
          {label} {required && <Text style={styles.requiredStar}>*</Text>}
        </Text>
        {isCustomSelected && (
          <TouchableOpacity
            onPress={() => {
              setIsCustomSelected(false);
              setModalVisible(true);
            }}
          >
            <Text style={[styles.backToMenuText, typography.labelMedium, { color: colors.primary }]}>Select from list</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Main Select Button (Drag Down Menu Trigger) */}
      {!isCustomSelected ? (
        <TouchableOpacity
          style={[
            styles.selectTrigger,
            modalVisible && styles.selectTriggerActive,
            Boolean(error) && styles.selectTriggerError,
            { backgroundColor: inputBackgroundColor, borderColor: colors.inputBorder },
          ]}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.7}
        >
          <View style={styles.leftContent}>
            {icon && (
              <Ionicons
                name={icon}
                size={18}
                color={isSelected ? colors.primary : colors.textMuted}
                style={styles.leadingIcon}
              />
            )}
            <Text
              style={[
                styles.triggerText,
                typography.bodyMedium,
                !isSelected && styles.placeholderText,
                { color: isSelected ? colors.text : colors.textMuted },
              ]}
              numberOfLines={1}
            >
              {displayLabel}
            </Text>
          </View>
          <View style={styles.arrowIconContainer}>
            <Ionicons
              name={modalVisible ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textSecondary}
            />
          </View>
        </TouchableOpacity>
      ) : (
        /* Custom Input Fallback */
        <View style={[styles.customInputContainer, { backgroundColor: inputBackgroundColor, borderColor: colors.primary }]}>
          <Ionicons
            name="create-outline"
            size={18}
            color={colors.primary}
            style={styles.leadingIcon}
          />
          <TextInput
            style={[styles.customTextInput, typography.bodyMedium, { color: colors.text }]}
            placeholder={customInputPlaceholder}
            placeholderTextColor={colors.textMuted}
            value={customText}
            onChangeText={handleCustomTextChange}
            autoFocus
          />
          <TouchableOpacity
            style={styles.clearCustomBtn}
            onPress={() => {
              setIsCustomSelected(false);
              setCustomText('');
            }}
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Helper text or Error */}
      {Boolean(error) ? (
        <Text style={[styles.errorText, typography.bodySmall, { color: colors.danger }]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helperText, typography.bodySmall, { color: colors.textSecondary }]}>{helperText}</Text>
      ) : null}

      {/* Dropdown Options Modal / Popover */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[styles.modalOverlay, { backgroundColor: modalOverlayColor }]}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={() => setModalVisible(false)}
            activeOpacity={1}
          />
          <View style={[styles.modalCard, Shadows.modal, { backgroundColor: modalBackgroundColor }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <View style={styles.modalHeaderLeft}>
                <Ionicons
                  name={isAddingCustom ? 'location' : 'list-outline'}
                  size={20}
                  color={colors.primary}
                />
                <Text style={[styles.modalTitle, typography.titleMedium, { color: colors.text }]}>
                  {isAddingCustom ? `Add Custom ${label}` : label}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.closeBtn, { backgroundColor: colors.background }]}
                onPress={() => {
                  setModalVisible(false);
                  setIsAddingCustom(false);
                  setSearchQuery('');
                }}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {isAddingCustom ? (
              <View style={styles.customAddCard}>
                <View style={[styles.customAddNoticeBox, { backgroundColor: colors.accentLight, borderColor: `${colors.primary}40` }]}>
                  <Ionicons name="information-circle" size={18} color={colors.primary} />
                  <Text style={[styles.customAddSubtitle, typography.bodySmall, { color: colors.primary }]}>
                    Can't find your city in the list? Enter its name below to add and select it for your account or service request:
                  </Text>
                </View>
                <TextInput
                  style={[styles.customModalInput, typography.bodyMedium, { backgroundColor: inputBackgroundColor, borderColor: colors.primary, color: colors.text }]}
                  placeholder={customInputPlaceholder}
                  placeholderTextColor={colors.textMuted}
                  value={newCustomInput}
                  onChangeText={setNewCustomInput}
                  autoFocus
                />
                <View style={styles.customAddBtnRow}>
                  <TouchableOpacity
                    style={[styles.customCancelBtn, { borderColor: colors.border }]}
                    onPress={() => setIsAddingCustom(false)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.customCancelBtnText, typography.labelMedium, { color: colors.textSecondary }]}>Back to List</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.customConfirmBtn,
                      !newCustomInput.trim() && styles.customConfirmBtnDisabled,
                      { backgroundColor: newCustomInput.trim() ? colors.primary : colors.textMuted },
                    ]}
                    disabled={!newCustomInput.trim()}
                    onPress={() => handleConfirmCustomAdd()}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                    <Text style={[styles.customConfirmBtnText, typography.labelMedium, { color: '#FFFFFF' }]}>Add & Select City</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                {/* Optional Search Bar */}
                {searchable && (
                  <View style={[styles.searchContainer, { backgroundColor: searchBackgroundColor, borderColor: colors.border }]}>
                    <Ionicons
                      name="search"
                      size={16}
                      color={colors.textSecondary}
                      style={{ marginRight: 6 }}
                    />
                    <TextInput
                      style={[styles.searchInput, typography.bodyMedium, { color: colors.text }]}
                      placeholder={searchPlaceholder}
                      placeholderTextColor={colors.textMuted}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      autoCorrect={false}
                    />
                    {Boolean(searchQuery) && (
                      <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {/* Options List */}
                <FlatList
                  data={filteredOptions}
                  keyExtractor={(item) => item.id}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={styles.optionsList}
                  renderItem={({ item }) => {
                    const isItemActive = value === item.label;
                    const isNotInList = isNotInListOption(item);
                    return (
                      <TouchableOpacity
                        style={[
                          styles.optionItem,
                          isItemActive && styles.optionItemActive,
                          isNotInList && styles.notInListOptionItem,
                          { backgroundColor: isItemActive ? optionActiveBackgroundColor : 'transparent' },
                        ]}
                        onPress={() => handleSelectItem(item)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.optionContent}>
                          <View style={styles.optionTitleRow}>
                            <Text
                              style={[
                                styles.optionLabel,
                                typography.bodyMedium,
                                isItemActive && styles.optionLabelActive,
                                isNotInList && styles.notInListOptionLabel,
                                { color: isItemActive ? colors.primary : isNotInList ? '#15803D' : colors.text },
                              ]}
                            >
                              {item.label}
                            </Text>
                            {Boolean(item.badge) && (
                              <View
                                style={[
                                  styles.badge,
                                  item.badge === 'URGENT' && styles.badgeUrgent,
                                  isNotInList && styles.notInListBadge,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.badgeText,
                                    typography.labelMedium,
                                    item.badge === 'URGENT' && styles.badgeTextUrgent,
                                    isNotInList && styles.notInListBadgeText,
                                  ]}
                                >
                                  {item.badge}
                                </Text>
                              </View>
                            )}
                          </View>
                          {Boolean(item.sublabel) && (
                            <Text
                              style={[
                                styles.optionSublabel,
                                typography.bodySmall,
                                isNotInList && styles.notInListOptionSublabel,
                                { color: isNotInList ? '#166534' : colors.textSecondary },
                              ]}
                            >
                              {item.sublabel}
                            </Text>
                          )}
                        </View>

                        {isNotInList ? (
                          <Ionicons name="add-circle" size={22} color={colors.primary} />
                        ) : isItemActive ? (
                          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                        ) : (
                          <Ionicons name="radio-button-off" size={18} color={colors.borderDark} />
                        )}
                      </TouchableOpacity>
                    );
                  }}
                  ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                      <Ionicons name="location-outline" size={28} color={colors.textMuted} />
                      <Text style={[styles.emptyText, typography.bodyMedium, { color: colors.textMuted }]}>No matching options found</Text>
                      {allowCustomInput && Boolean(searchQuery.trim()) && (
                        <TouchableOpacity
                          style={[styles.addNotFoundBtn, { backgroundColor: colors.primary }]}
                          onPress={() => handleConfirmCustomAdd(searchQuery.trim())}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="add-circle" size={16} color="#FFFFFF" />
                          <Text style={[styles.addNotFoundBtnText, typography.labelMedium, { color: '#FFFFFF' }]}>
                            Add "{searchQuery.trim()}" as custom city
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  }
                />
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  requiredStar: {
    color: '#EF4444',
  },
  backToMenuText: {
    fontSize: 12,
    fontWeight: '600',
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    height: 46,
  },
  selectTriggerActive: {
    borderColor: '#1E3A8A',
  },
  selectTriggerError: {
    borderColor: '#EF4444',
  },
  leftContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  leadingIcon: {
    marginRight: 8,
  },
  triggerText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  placeholderText: {
    fontWeight: '400',
  },
  arrowIconContainer: {
    marginLeft: 6,
  },
  customInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    height: 46,
  },
  customTextInput: {
    flex: 1,
    fontSize: 14,
  },
  clearCustomBtn: {
    padding: 4,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
  },
  helperText: {
    fontSize: 11,
    marginTop: 4,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '75%',
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    paddingBottom: Spacing.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
    borderRadius: BorderRadius.full,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    height: 38,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
  optionsList: {
    paddingHorizontal: Spacing.sm,
    marginVertical: Spacing.xs,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    marginVertical: 2,
  },
  optionItemActive: {},
  optionContent: {
    flex: 1,
    paddingRight: 8,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  optionLabelActive: {
    fontWeight: '700',
  },
  optionSublabel: {
    fontSize: 11,
    marginTop: 2,
  },
  badge: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  badgeUrgent: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  badgeTextUrgent: {
    color: '#EF4444',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: 6,
  },
  emptyText: {
    fontSize: 13,
  },
  notInListOptionItem: {
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginVertical: 4,
  },
  notInListOptionLabel: {
    fontWeight: '700',
  },
  notInListOptionSublabel: {},
  notInListBadge: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  notInListBadgeText: {
    color: '#15803D',
  },
  customAddCard: {
    padding: Spacing.md,
  },
  customAddHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  customAddTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  customAddNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    gap: 8,
    marginBottom: Spacing.md,
    borderWidth: 1,
  },
  customAddSubtitle: {
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  customModalInput: {
    borderWidth: 1.5,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: Spacing.md,
  },
  customAddBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  customCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customCancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  customConfirmBtn: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: 10,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  customConfirmBtnDisabled: {
    opacity: 0.5,
  },
  customConfirmBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  addNotFoundBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    gap: 6,
    marginTop: 6,
  },
  addNotFoundBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});