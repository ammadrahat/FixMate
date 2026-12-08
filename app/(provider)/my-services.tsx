import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Switch,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '@/components/Header';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/Button';
import { Spacing, BorderRadius, Shadows, ColorsType } from '@/constants/Theme';
import { useTheme } from '@/context/ThemeContext';
import { PREDEFINED_TRADES } from '@/constants/Categories';
import { useAuth } from '@/context/AuthContext';
import { useSyncedServices } from '@/context/SyncContext';
import { ProviderService } from '@/types';

export default function MyServicesScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { user, profile, isRoot } = useAuth();
  const currentProviderId = user?.id || profile?.id || 'prov-1';
  const { providerServices, createService, toggleService, deleteService } = useSyncedServices(currentProviderId, isRoot);

  const [modalVisible, setModalVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(PREDEFINED_TRADES[0] || 'Plumbing');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('');

  // Form errors
  const [errors, setErrors] = useState<{
    title?: string;
    description?: string;
    price?: string;
    duration?: string;
  }>({});

  const resetForm = () => {
    setTitle('');
    setCategory(PREDEFINED_TRADES[0] || 'Plumbing');
    setDescription('');
    setPrice('');
    setDuration('');
    setErrors({});
  };

  const handleOpenModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    resetForm();
    setModalVisible(false);
  };

  const validateForm = () => {
    const newErrors: {
      title?: string;
      description?: string;
      price?: string;
      duration?: string;
    } = {};

    if (!title.trim()) {
      newErrors.title = 'Title is required';
    }
    if (!description.trim()) {
      newErrors.description = 'Description is required';
    }
    const parsedPrice = parseFloat(price);
    if (!price.trim() || isNaN(parsedPrice) || parsedPrice <= 0) {
      newErrors.price = 'Please enter a valid price (PKR)';
    }
    if (!duration.trim()) {
      newErrors.duration = 'Estimated duration is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreateService = async () => {
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const result = await createService({
        provider_id: currentProviderId,
        provider_name: profile?.full_name || 'FixMate Verified Pro',
        title: title.trim(),
        category,
        description: description.trim(),
        price: parseFloat(price.trim()),
        duration: duration.trim(),
      });

      handleCloseModal();
      Alert.alert(
        result?.isOffline ? 'Saved Offline' : 'Success',
        result?.isOffline
          ? 'Your service ad was saved locally and will automatically sync to Supabase once connected.'
          : 'Your service ad has been saved to Supabase and is now live.'
      );
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to create service ad. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (service: ProviderService) => {
    if (!isRoot && service.provider_id && service.provider_id !== currentProviderId) {
      Alert.alert('Permission Denied', 'You cannot modify a service created by another provider.');
      return;
    }
    try {
      await toggleService(service.id, isRoot ? 'root' : currentProviderId);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to update service status.');
    }
  };

  const handleDelete = (service: ProviderService) => {
    if (!isRoot && service.provider_id && service.provider_id !== currentProviderId) {
      Alert.alert('Permission Denied', 'You cannot delete a service created by another provider.');
      return;
    }
    Alert.alert(
      isRoot ? '⚡ Root Superuser Delete' : 'Delete Service Ad',
      `Are you sure you want to delete "${service.title}"? This action will permanently remove the ad from FixMate.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isRoot ? 'Delete as Root' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteService(service.id, isRoot ? 'root' : currentProviderId);
              Alert.alert('Deleted', 'Service ad has been permanently deleted.');
            } catch (error: any) {
              Alert.alert('Error', error?.message || 'Failed to delete service.');
            }
          },
        },
      ]
    );
  };

  const services = providerServices || [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title={isRoot ? 'All Services (Root)' : 'My Services'}
        subtitle={isRoot ? 'Elevated privileges: View and delete any provider advertisement' : 'Manage your service ads, rates & availability'}
      />

      {isRoot && (
        <View style={styles.rootAdminAlert}>
          <Ionicons name="shield-checkmark" size={20} color={isDark ? '#E9D5FF' : '#7E22CE'} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rootAdminAlertTitle}>⚡ Root Administrator Mode Active</Text>
            <Text style={styles.rootAdminAlertSubtitle}>
              Viewing all {services.length} services across all providers. You have superuser privileges to delete any ad.
            </Text>
          </View>
        </View>
      )}

      <View style={styles.topBar}>
        <View>
          <Text style={styles.servicesCount}>
            {services.length} {services.length === 1 ? 'Service Ad' : 'Service Ads'}
          </Text>
          <Text style={styles.servicesSubtext}>Active ads are visible to customers</Text>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={handleOpenModal}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Post New Ad</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {services.length === 0 ? (
          <EmptyState
            icon="pricetags-outline"
            title="No Services Created Yet"
            description="Offer your skills to customers across the city. Create and post your first service advertisement."
            actionTitle="Post a Service"
            onActionPress={handleOpenModal}
          />
        ) : (
          services.map((service: ProviderService) => (
            <View key={service.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.headerBadgesRow}>
                  <View style={styles.categoryBadge}>
                    <Ionicons name="briefcase-outline" size={13} color={colors.primary} />
                    <Text style={styles.categoryBadgeText}>{service.category}</Text>
                  </View>
                  {isRoot && (
                    <View style={styles.rootOwnerPill}>
                      <Ionicons name="person-circle-outline" size={13} color={isDark ? '#E9D5FF' : '#7E22CE'} />
                      <Text style={styles.rootOwnerText} numberOfLines={1}>
                        {service.provider_name || service.provider_id}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.statusToggleContainer}>
                  <Text
                    style={[
                      styles.statusLabel,
                      { color: service.is_active ? colors.success : colors.textMuted },
                    ]}
                  >
                    {service.is_active ? 'Active' : 'Inactive'}
                  </Text>
                  <Switch
                    value={service.is_active}
                    onValueChange={() => handleToggle(service)}
                    trackColor={{ false: colors.border, true: colors.successLight }}
                    thumbColor={service.is_active ? colors.success : colors.textMuted}
                    style={styles.switch}
                  />
                </View>
              </View>

              <Text style={styles.cardTitle}>{service.title}</Text>
              <Text style={styles.cardDescription}>{service.description}</Text>

              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Ionicons name="pricetag-outline" size={15} color={colors.primary} />
                  <Text style={styles.priceText}>
                    PKR {service.price ? service.price.toLocaleString() : '0'}
                  </Text>
                </View>

                <View style={styles.metaItem}>
                  <Ionicons name="time-outline" size={15} color={colors.textSecondary} />
                  <Text style={styles.durationText}>{service.duration}</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <TouchableOpacity
                  style={[
                    styles.footerToggleBtn,
                    service.is_active ? styles.pauseBtn : styles.activateBtn,
                  ]}
                  onPress={() => handleToggle(service)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={service.is_active ? 'pause-circle-outline' : 'play-circle-outline'}
                    size={16}
                    color={service.is_active ? (isDark ? '#FCD34D' : '#B45309') : (isDark ? '#6EE7B7' : colors.success)}
                  />
                  <Text
                    style={[
                      styles.footerToggleBtnText,
                      { color: service.is_active ? (isDark ? '#FCD34D' : '#B45309') : (isDark ? '#6EE7B7' : colors.success) },
                    ]}
                  >
                    {service.is_active ? 'Pause Ad' : 'Activate Ad'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.deleteButton, isRoot && styles.rootDeleteButton]}
                  onPress={() => handleDelete(service)}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={isRoot ? (isDark ? '#E9D5FF' : '#7E22CE') : colors.danger}
                  />
                  <Text
                    style={[
                      styles.deleteButtonText,
                      isRoot && styles.rootDeleteButtonText,
                    ]}
                  >
                    {isRoot ? 'Delete as Root' : 'Delete'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create Service Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={handleCloseModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Post Service Ad</Text>
                <Text style={styles.modalSubtitle}>Reach new customers looking for work</Text>
              </View>
              <TouchableOpacity
                onPress={handleCloseModal}
                style={styles.closeButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalForm}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Service Title */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Service Title *</Text>
                <TextInput
                  style={[styles.input, errors.title ? styles.inputError : null]}
                  placeholder="e.g. Complete Bathroom Plumbing Repair"
                  placeholderTextColor={colors.textMuted}
                  value={title}
                  onChangeText={(val) => {
                    setTitle(val);
                    if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                  }}
                />
                {errors.title && <Text style={styles.errorText}>{errors.title}</Text>}
              </View>

              {/* Category Picker using PREDEFINED_TRADES */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Category / Trade *</Text>
                <Text style={styles.helperText}>Select the best fitting trade category</Text>
                <View style={styles.tradeChipsContainer}>
                  {PREDEFINED_TRADES.map((trade) => {
                    const isSelected = category === trade;
                    return (
                      <TouchableOpacity
                        key={trade}
                        style={[styles.tradeChip, isSelected && styles.tradeChipSelected]}
                        onPress={() => setCategory(trade)}
                        activeOpacity={0.7}
                      >
                        {isSelected && (
                          <Ionicons
                            name="checkmark-circle"
                            size={14}
                            color="#FFFFFF"
                            style={styles.tradeChipCheck}
                          />
                        )}
                        <Text
                          style={[
                            styles.tradeChipText,
                            isSelected && styles.tradeChipTextSelected,
                          ]}
                        >
                          {trade}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Description */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Description *</Text>
                <TextInput
                  style={[
                    styles.input,
                    styles.textArea,
                    errors.description ? styles.inputError : null,
                  ]}
                  placeholder="Describe the service, what's included, and any equipment needed..."
                  placeholderTextColor={colors.textMuted}
                  value={description}
                  onChangeText={(val) => {
                    setDescription(val);
                    if (errors.description)
                      setErrors((prev) => ({ ...prev, description: undefined }));
                  }}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                {errors.description && (
                  <Text style={styles.errorText}>{errors.description}</Text>
                )}
              </View>

              {/* Price */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Starting Price (PKR) *</Text>
                <View style={[styles.inputPrefixWrapper, errors.price ? styles.inputError : null]}>
                  <Text style={styles.prefixText}>PKR</Text>
                  <TextInput
                    style={styles.prefixedInput}
                    placeholder="e.g. 1500"
                    placeholderTextColor={colors.textMuted}
                    value={price}
                    onChangeText={(val) => {
                      setPrice(val.replace(/[^0-9.]/g, ''));
                      if (errors.price) setErrors((prev) => ({ ...prev, price: undefined }));
                    }}
                    keyboardType="numeric"
                  />
                </View>
                {errors.price && <Text style={styles.errorText}>{errors.price}</Text>}
              </View>

              {/* Estimated Duration */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Estimated Duration *</Text>
                <TextInput
                  style={[styles.input, errors.duration ? styles.inputError : null]}
                  placeholder="e.g. 1-2 hours, Same day, 30 mins"
                  placeholderTextColor={colors.textMuted}
                  value={duration}
                  onChangeText={(val) => {
                    setDuration(val);
                    if (errors.duration)
                      setErrors((prev) => ({ ...prev, duration: undefined }));
                  }}
                />
                {errors.duration && <Text style={styles.errorText}>{errors.duration}</Text>}
              </View>

              <View style={styles.modalActions}>
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={handleCloseModal}
                  style={styles.cancelBtn}
                />
                <Button
                  title={isSubmitting ? 'Posting...' : 'Post Service Ad'}
                  onPress={handleCreateService}
                  loading={isSubmitting}
                  style={styles.submitBtn}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (colors: ColorsType, isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.md,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    servicesCount: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
    },
    servicesSubtext: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    rootAdminAlert: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#3B0764' : '#FAF5FF',
      borderWidth: 1,
      borderColor: isDark ? '#7E22CE' : '#E9D5FF',
      padding: Spacing.md,
      marginHorizontal: Spacing.md,
      marginTop: Spacing.sm,
      borderRadius: BorderRadius.md,
      gap: 10,
    },
    rootAdminAlertTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: isDark ? '#F3E8FF' : '#6B21A8',
    },
    rootAdminAlertSubtitle: {
      fontSize: 11,
      color: isDark ? '#E9D5FF' : '#7E22CE',
      marginTop: 2,
      lineHeight: 15,
    },
    headerBadgesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    rootOwnerPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#3B0764' : '#F3E8FF',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: BorderRadius.full,
      gap: 4,
      maxWidth: 160,
    },
    rootOwnerText: {
      fontSize: 10,
      fontWeight: '700',
      color: isDark ? '#E9D5FF' : '#7E22CE',
    },
    addButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingVertical: 9,
      paddingHorizontal: 14,
      borderRadius: BorderRadius.md,
      gap: 6,
      ...Shadows.card,
    },
    addButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
    scrollContent: {
      padding: Spacing.md,
      paddingBottom: Spacing.xxl,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      ...Shadows.card,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.sm,
    },
    categoryBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.accentLight,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: BorderRadius.sm,
      gap: 4,
    },
    categoryBadgeText: {
      fontSize: 12,
      fontWeight: '600',
      color: isDark ? '#E0F2FE' : colors.primary,
    },
    statusToggleContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    statusLabel: {
      fontSize: 12,
      fontWeight: '600',
    },
    switch: {
      transform: Platform.OS === 'ios' ? [{ scaleX: 0.8 }, { scaleY: 0.8 }] : [],
    },
    cardTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 6,
    },
    cardDescription: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 19,
      marginBottom: Spacing.md,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: BorderRadius.md,
      marginBottom: Spacing.md,
      gap: 16,
    },
    metaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    priceText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.primary,
    },
    durationText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.divider,
      paddingTop: Spacing.sm,
    },
    footerToggleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: BorderRadius.sm,
      gap: 5,
    },
    pauseBtn: {
      backgroundColor: colors.warningLight,
    },
    activateBtn: {
      backgroundColor: colors.successLight,
    },
    footerToggleBtnText: {
      fontSize: 12,
      fontWeight: '600',
    },
    deleteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: BorderRadius.sm,
      backgroundColor: colors.dangerLight,
      gap: 4,
    },
    deleteButtonText: {
      color: isDark ? '#FCA5A5' : colors.danger,
      fontSize: 12,
      fontWeight: '600',
    },
    rootDeleteButton: {
      backgroundColor: isDark ? '#3B0764' : '#F3E8FF',
      borderWidth: 1,
      borderColor: isDark ? '#7E22CE' : '#D8B4FE',
    },
    rootDeleteButtonText: {
      color: isDark ? '#E9D5FF' : '#7E22CE',
      fontWeight: '700',
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: colors.modalBackdrop,
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      maxHeight: '90%',
      paddingBottom: Spacing.xl,
      ...Shadows.modal,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      padding: Spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalTitle: {
      fontSize: 19,
      fontWeight: '700',
      color: colors.text,
    },
    modalSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 2,
    },
    closeButton: {
      padding: 4,
    },
    modalForm: {
      padding: Spacing.lg,
    },
    inputGroup: {
      marginBottom: Spacing.md,
    },
    label: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 6,
    },
    helperText: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 8,
    },
    input: {
      backgroundColor: colors.inputBackground,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: BorderRadius.md,
      paddingHorizontal: 14,
      paddingVertical: 11,
      fontSize: 14,
      color: colors.text,
    },
    textArea: {
      minHeight: 88,
    },
    inputError: {
      borderColor: colors.danger,
    },
    errorText: {
      fontSize: 12,
      color: colors.danger,
      marginTop: 4,
    },
    tradeChipsContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    tradeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: BorderRadius.full,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tradeChipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    tradeChipCheck: {
      marginRight: 4,
    },
    tradeChipText: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    tradeChipTextSelected: {
      color: '#FFFFFF',
      fontWeight: '600',
    },
    inputPrefixWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.inputBackground,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: BorderRadius.md,
      paddingHorizontal: 14,
    },
    prefixText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.primary,
      marginRight: 8,
    },
    prefixedInput: {
      flex: 1,
      paddingVertical: 11,
      fontSize: 14,
      color: colors.text,
    },
    modalActions: {
      flexDirection: 'row',
      gap: 12,
      marginTop: Spacing.md,
      marginBottom: Spacing.xl,
    },
    cancelBtn: {
      flex: 1,
    },
    submitBtn: {
      flex: 2,
    },
  });
