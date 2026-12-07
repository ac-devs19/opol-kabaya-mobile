import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Text } from "@/components/ui/text";
import { Icon } from "@/components/ui/icon";
import {
  Trash2,
  ShieldAlert,
  UserRound,
  FileText,
  LockKeyhole,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import axios from "@/api/axios";
import { useAuth } from "@/contexts/auth-context";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import PinInput from "@/components/pin-input";
import NumberPad from "@/components/number-pad";
import type { AxiosError } from "axios";

const deletedData = [
  "Personal information and account profile",
  "Registered email and contact information",
  "Resident identification and account details",
  "Uploaded identification documents",
  "Selfie and facial verification photographs",
  "Authentication credentials and associated device information",
  "Other personal information associated with your account",
];

const retainedData = [
  {
    title: "Official and Government Records",
    description:
      "Records that must be preserved under applicable laws and government records retention requirements.",
  },
  {
    title: "Security and Fraud Prevention",
    description:
      "Information necessary to investigate security incidents, prevent fraudulent activities, or comply with legal obligations.",
  },
];

const formSchema = z.object({
  password: z.string().length(4, "Enter your 4-digit PIN"),
});

type FormSchema = z.infer<typeof formSchema>;

type DeletionRequest = {
  id: number;
  status: "pending" | "approved" | "rejected" | "completed";
  created_at: string;
  admin_remarks?: string | null;
};

type ApiError = {
  message?: string;
  errors?: {
    password?: string[];
  };
};

const statusConfig = {
  pending: {
    title: "Request Pending",
    description:
      "Your account deletion request is waiting for administrator review.",
  },
  approved: {
    title: "Request Approved",
    description:
      "Your account deletion request has been approved and is awaiting processing.",
  },
  rejected: {
    title: "Request Rejected",
    description:
      "Your account deletion request was rejected. Please review the administrator's remarks.",
  },
  completed: {
    title: "Deletion Completed",
    description: "Your account deletion request has been processed.",
  },
};

export default function DeleteAccount() {
  const { user } = useAuth();

  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const bottomSheetModalRef = useRef<BottomSheetModal>(null);
  const submittedRef = useRef(false);

  const snapPoints = useMemo(() => ["65%"], []);

  const { control, handleSubmit, watch, resetField, setError } =
    useForm<FormSchema>({
      resolver: zodResolver(formSchema),
      defaultValues: {
        password: "",
      },
    });

  const password = watch("password");

  const {
    data: deletionRequest,
    isLoading: isCheckingStatus,
    refetch: refetchStatus,
  } = useQuery<DeletionRequest | null>({
    queryKey: ["account-deletion-request"],
    queryFn: async () => {
      const response = await axios.get("/delete-request");

      return response.data?.data ?? null;
    },
    retry: false,
  });

  const handleOpen = useCallback(() => {
    submittedRef.current = false;
    resetField("password");
    bottomSheetModalRef.current?.present();
  }, [resetField]);

  const handleClose = useCallback(() => {
    if (submitting) return;

    bottomSheetModalRef.current?.close();
    resetField("password");
  }, [resetField, submitting]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior={submitting ? "none" : "close"}
      />
    ),
    [submitting],
  );

  const deleteAccountMutation = useMutation({
    mutationFn: async (data: FormSchema) => {
      const response = await axios.post("/delete-request", {
        password: data.password,
      });

      return response.data;
    },

    onSuccess: async (response) => {
      bottomSheetModalRef.current?.close();
      resetField("password");

      await refetchStatus();

      Alert.alert(
        "Request Submitted",
        response?.message ||
          "Your account deletion request has been submitted successfully.",
        [
          {
            text: "OK",
          },
        ],
      );
    },

    onError: (error: AxiosError<ApiError>) => {
      const message =
        error.response?.data?.message ||
        "Unable to submit your request. Please try again.";

      const pinError = error.response?.data?.errors?.password?.[0];

      if (pinError) {
        setError("password", {
          type: "server",
          message: pinError,
        });
      }

      Alert.alert("Unable to Submit Request", message);
    },

    onSettled: () => {
      setSubmitting(false);
      submittedRef.current = false;
    },
  });

  const onSubmit = useCallback(
    (data: FormSchema) => {
      if (submittedRef.current || deleteAccountMutation.isPending) {
        return;
      }

      submittedRef.current = true;
      setSubmitting(true);

      deleteAccountMutation.mutate(data);
    },
    [deleteAccountMutation],
  );

  useEffect(() => {
    if (
      password.length === 4 &&
      !submittedRef.current &&
      !deleteAccountMutation.isPending &&
      bottomSheetModalRef.current
    ) {
      handleSubmit(onSubmit)();
    }
  }, [password, handleSubmit, onSubmit, deleteAccountMutation.isPending]);

  const InfoCard = ({
    icon,
    title,
    description,
  }: {
    icon: any;
    title: string;
    description: string;
  }) => (
    <View className="flex-row gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="size-10 items-center justify-center rounded-xl bg-secondary">
        <Icon as={icon} size={19} className="text-foreground" />
      </View>

      <View className="flex-1">
        <Text className="font-quicksand-semibold text-sm">{title}</Text>

        <Text className="mt-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
          {description}
        </Text>
      </View>
    </View>
  );

  const currentRequest = deletionRequest
    ? statusConfig[deletionRequest.status]
    : null;

  const hasActiveRequest =
    deletionRequest &&
    ["pending", "approved", "completed"].includes(deletionRequest.status);

  return (
    <>
      <SafeAreaView edges={["bottom"]} className="flex-1 bg-background">
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: 40,
          }}
        >
          <View className="px-5 pt-5">
            <View className="items-center rounded-3xl border border-destructive/20 bg-destructive/5 px-5 py-7">
              <View className="mb-4 size-16 items-center justify-center rounded-2xl bg-destructive/10">
                <Icon
                  as={Trash2}
                  size={30}
                  strokeWidth={1.8}
                  className="text-destructive"
                />
              </View>

              <Text className="text-center font-quicksand-bold text-xl">
                Delete Your Account
              </Text>

              <Text className="mt-2 text-center font-quicksand-medium text-xs leading-5 text-muted-foreground">
                We're sorry to see you go. You can request the permanent
                deletion of your Kabaya account and associated personal data.
              </Text>
            </View>

            <View className="mt-5 flex-row gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4">
              <Icon
                as={AlertTriangle}
                size={20}
                className="mt-0.5 text-destructive"
              />

              <View className="flex-1">
                <Text className="font-quicksand-bold text-sm text-destructive">
                  This action is serious
                </Text>

                <Text className="mt-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
                  Account deletion may permanently remove your access to Kabaya
                  services and eligible personal information. Information that
                  must legally be retained may be kept for the required period.
                </Text>
              </View>
            </View>

            {isCheckingStatus ? (
              <View className="mt-5 flex-row items-center justify-center gap-2 rounded-2xl border border-border p-4">
                <ActivityIndicator />
                <Text className="font-quicksand-medium text-xs text-muted-foreground">
                  Checking deletion request...
                </Text>
              </View>
            ) : currentRequest ? (
              <View className="mt-5 rounded-2xl border border-border bg-card p-4">
                <View className="flex-row items-center gap-3">
                  <View className="size-10 items-center justify-center rounded-xl bg-secondary">
                    <Icon as={Clock} size={20} className="text-foreground" />
                  </View>

                  <View className="flex-1">
                    <Text className="font-quicksand-bold text-sm">
                      {currentRequest.title}
                    </Text>

                    <Text className="mt-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
                      {currentRequest.description}
                    </Text>
                  </View>
                </View>

                <Text className="mt-3 font-quicksand-medium text-xs text-muted-foreground">
                  Request ID: #{deletionRequest?.id}
                </Text>

                {deletionRequest?.admin_remarks ? (
                  <View className="mt-3 rounded-xl bg-secondary p-3">
                    <Text className="font-quicksand-semibold text-xs">
                      Administrator Remarks
                    </Text>

                    <Text className="mt-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
                      {deletionRequest.admin_remarks}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <View className="mt-7">
              <Text className="mb-3 font-quicksand-bold text-lg">
                Account Information
              </Text>

              <View className="rounded-2xl border border-border bg-card p-4">
                <View className="flex-row items-center">
                  <View className="size-11 items-center justify-center rounded-xl bg-primary/10">
                    <Icon as={UserRound} size={21} className="text-primary" />
                  </View>

                  <View className="ml-3 flex-1">
                    <Text className="font-quicksand-semibold text-sm">
                      {user?.first_name} {user?.last_name}
                    </Text>

                    <Text className="mt-1 font-quicksand-medium text-xs text-muted-foreground">
                      {user?.email}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <View className="mt-7">
              <Text className="font-quicksand-bold text-lg">
                Data That Will Be Deleted
              </Text>

              <Text className="mb-4 mt-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
                After verification and processing, the following information
                will be deleted where applicable:
              </Text>

              <View className="rounded-2xl border border-border bg-card p-4">
                {deletedData.map((item, index) => (
                  <View
                    key={index}
                    className={`flex-row gap-3 py-3 ${
                      index !== deletedData.length - 1
                        ? "border-b border-border"
                        : ""
                    }`}
                  >
                    <Icon
                      as={CheckCircle2}
                      size={17}
                      className="mt-0.5 text-destructive"
                    />

                    <Text className="flex-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <View className="mt-7">
              <Text className="mb-3 font-quicksand-bold text-lg">
                Data That May Be Retained
              </Text>

              <View className="gap-3">
                {retainedData.map((item, index) => (
                  <InfoCard
                    key={index}
                    icon={LockKeyhole}
                    title={item.title}
                    description={item.description}
                  />
                ))}
              </View>

              <View className="mt-3 rounded-2xl bg-secondary p-4">
                <Text className="font-quicksand-semibold text-xs">
                  Data Retention Period
                </Text>

                <Text className="mt-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
                  Records required to be retained will be kept only for the
                  applicable legally prescribed retention period. They will be
                  securely disposed of when that period expires.
                </Text>
              </View>
            </View>

            <View className="mt-7">
              <Text className="mb-3 font-quicksand-bold text-lg">
                What Happens Next?
              </Text>

              <View className="gap-3">
                <InfoCard
                  icon={FileText}
                  title="1. Submit Request"
                  description="Your account deletion request will be submitted for review."
                />

                <InfoCard
                  icon={ShieldAlert}
                  title="2. Identity Verification"
                  description="The administrator will verify your identity before processing the request."
                />

                <InfoCard
                  icon={Clock}
                  title="3. Processing"
                  description="Your request will be processed according to applicable policies and retention requirements."
                />
              </View>
            </View>

            {!hasActiveRequest && (
              <>
                <Pressable
                  onPress={() => setConfirmed((previous) => !previous)}
                  className="mt-7 flex-row items-start gap-3 rounded-2xl border border-border bg-card p-4 active:opacity-70"
                >
                  <View
                    className={`mt-0.5 size-5 items-center justify-center rounded-md border ${
                      confirmed
                        ? "border-primary bg-primary"
                        : "border-muted-foreground"
                    }`}
                  >
                    {confirmed && (
                      <Icon
                        as={CheckCircle2}
                        size={15}
                        className="text-primary-foreground"
                      />
                    )}
                  </View>

                  <Text className="flex-1 font-quicksand-medium text-xs leading-5 text-muted-foreground">
                    I understand the consequences of account deletion and
                    acknowledge that my eligible personal information will be
                    deleted after my request is verified and processed.
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    if (!confirmed) {
                      Alert.alert(
                        "Confirmation Required",
                        "Please acknowledge the account deletion terms before continuing.",
                      );
                      return;
                    }

                    Alert.alert(
                      "Request Account Deletion",
                      "Are you sure you want to proceed? You will need to verify your current PIN.",
                      [
                        {
                          text: "Cancel",
                          style: "cancel",
                        },
                        {
                          text: "Continue",
                          style: "destructive",
                          onPress: handleOpen,
                        },
                      ],
                    );
                  }}
                  disabled={deleteAccountMutation.isPending}
                  className="mt-5 h-14 flex-row items-center justify-center gap-2 rounded-2xl bg-destructive active:opacity-80"
                >
                  <Icon as={Trash2} size={19} className="text-white" />

                  <Text className="font-quicksand-bold text-sm text-white">
                    Request Account Deletion
                  </Text>
                </Pressable>
              </>
            )}

            <Pressable
              onPress={() => router.back()}
              className="mt-3 h-12 items-center justify-center"
            >
              <Text className="font-quicksand-semibold text-sm text-muted-foreground">
                Cancel and Go Back
              </Text>
            </Pressable>

            <View className="mt-5 items-center">
              <Text className="font-quicksand-medium text-[10px] text-muted-foreground">
                Kabaya · Your privacy matters
              </Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        snapPoints={snapPoints}
        backdropComponent={renderBackdrop}
        enablePanDownToClose={!submitting}
        onDismiss={() => {
          if (!submitting) {
            resetField("password");
          }
        }}
      >
        <BottomSheetView className="flex-1">
          <SafeAreaView edges={["bottom"]} className="flex-1">
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <View className="flex-1 justify-between p-5">
                  <View className="items-center">
                    <View className="mb-4 size-14 items-center justify-center rounded-full bg-destructive/10">
                      <Icon
                        as={LockKeyhole}
                        size={25}
                        className="text-destructive"
                      />
                    </View>

                    <Text className="font-quicksand-bold text-xl">
                      Verify Your PIN
                    </Text>

                    <Text className="mt-1 text-center font-quicksand-medium text-sm text-muted-foreground">
                      Enter your current 4-digit PIN to submit your deletion
                      request.
                    </Text>

                    <View className="mt-6 w-full">
                      <PinInput
                        value={value}
                        length={4}
                        error={deleteAccountMutation.isError}
                      />
                    </View>

                    {deleteAccountMutation.isError && (
                      <Text className="mt-3 text-center font-quicksand-semibold text-xs text-destructive">
                        {(deleteAccountMutation.error as AxiosError<ApiError>)
                          ?.response?.data?.errors?.password?.[0] ||
                          deleteAccountMutation.error?.message ||
                          "Unable to submit your request. Please try again."}
                      </Text>
                    )}

                    {submitting && (
                      <View className="mt-4 flex-row items-center gap-2">
                        <ActivityIndicator color="#D61F50" />

                        <Text className="font-quicksand-medium text-xs text-muted-foreground">
                          Submitting deletion request...
                        </Text>
                      </View>
                    )}
                  </View>

                  <NumberPad value={value} onChange={onChange} maxLength={4} />
                </View>
              )}
            />
          </SafeAreaView>
        </BottomSheetView>
      </BottomSheetModal>
    </>
  );
}
