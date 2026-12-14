import { useContext, useEffect, useRef, useState } from "react";
import { FirebaseContext } from "@framework/FirebaseContext";
import { useRushConfig } from "@framework/RushConfigContext";
import { ref, update } from "firebase/database";
import { getDownloadURL, ref as sRef, uploadBytes } from "firebase/storage";
import Swal from "sweetalert2";
import FailureNotif from "@portal/FailureNotif";
import { CheckCircle2Icon, CircleHelpIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { Textarea } from "@/Components/ui/textarea";
import { Label } from "@/Components/ui/label";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/Components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/Components/ui/select";

const programTagClassName =
  "rush-program-tag inline-flex items-center gap-1 rounded-[4px] border border-[#c4b4d8] bg-[#f0eaf8] px-2.5 py-1 text-xs font-medium text-[#30194d]";

function SubmittedLinkedIn({ value }: { value: string }) {
  const profile = (value || "")
    .trim()
    .replace(/^(?:(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/in\/|\/?in\/)/i, "")
    .split(/[?#]/)[0]
    .trim();

  if (!profile) return <p className="mt-2 text-sm">Not provided</p>;

  return (
    <a
      href={`https://www.linkedin.com/in/${profile}`}
      target="_blank"
      rel="noopener noreferrer"
      className="rush-linkedin-preview mt-2 flex items-center text-sm"
    >
      <span className="wrap-anywhere">
        linkedin.com/in/
        <span className="font-semibold text-[#4e2a84] hover:text-[#30194d]">
          {profile}
        </span>
      </span>
    </a>
  );
}

export default function Application(props: {
  user: any;
  userEntry: ProfileType;
  readonly: boolean;
}) {
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const hometownRef = useRef(null);
  const majorRef = useRef(null);
  const gpaRef = useRef(null);
  const linkedinRef = useRef(null);
  const techInterestRef = useRef(null);
  const scientificBreakthroughRef = useRef(null);
  const brandCompanyRef = useRef(null);
  const passionRef = useRef(null);
  const funFactRef = useRef(null);
  const whyKTPRef = useRef(null);
  const resumeRef = useRef(null);
  const pfpRef = useRef(null);
  const pfpImgRef = useRef(null);

  const database = useContext(FirebaseContext).database;
  const storage = useContext(FirebaseContext).storage;
  const { applicationDeadline, cycleName, contactEmail = "ktpnorthwestern@gmail.com" } = useRushConfig();

  const [showFailureNotif, setFailureNotif] = useState(false);
  const [resumeAdded, setResumeAdded] = useState(false);
  const [pfpAdded, setPfpAdded] = useState(false);
  const [gender, setGender] = useState("Female");
  const [grade, setGrade] = useState("Freshman");
  const [majors, setMajors] = useState<string[]>([]);
  const [majorQuery, setMajorQuery] = useState("");
  const [minors, setMinors] = useState<string[]>([]);
  const [minorQuery, setMinorQuery] = useState("");
  useEffect(() => {
    if (props.user) {
      emailRef.current.value = props.user.email;
    }
  }, [props.user]);

  useEffect(() => {
    if (new Date() > new Date(applicationDeadline) && !props.readonly) {
      Swal.fire({
        icon: "error",
        title: "Applications are closed!",
        text: `Applications for ${cycleName} are closed.`,
      }).then(() => {
        window.location.href = "https://ktpnu.com";
      });
    }
  }, [props.readonly, applicationDeadline, cycleName]);

  useEffect(() => {
    if (props.userEntry.fullName) {
      nameRef.current.value = props.userEntry.fullName || "";
      hometownRef.current.value = props.userEntry.hometown || "";
      setGender(props.userEntry.gender || "Female");
      setGrade(props.userEntry.grade || "Freshman");
      setMajors(
        (props.userEntry.major || "")
          .split(",")
          .map((m: string) => m.trim())
          .filter(Boolean)
      );
      setMinors(
        (props.userEntry.minor || "")
          .split(",")
          .map((m: string) => m.trim())
          .filter(Boolean)
      );
      gpaRef.current.value = props.userEntry.gpa || "";
      if (linkedinRef.current) {
        linkedinRef.current.value = props.userEntry.linkedinURL || "";
      }
      techInterestRef.current.value = props.userEntry.techInterest || "";
      whyKTPRef.current.value = props.userEntry.whyKTP || "";
      scientificBreakthroughRef.current.value =
        props.userEntry.scientificBreakthrough || "";
      brandCompanyRef.current.value = props.userEntry.brandCompany || "";
      passionRef.current.value = props.userEntry.passion || "";
      funFactRef.current.value = props.userEntry.funFact || "";
      if (props.userEntry.PfpURL) {
        pfpImgRef.current.src = props.userEntry.PfpURL;
      }
    }
  }, [props.userEntry]);

  function getListString(items: string[], query: string) {
    const pending = query.trim();
    const list =
      pending && !items.some((m) => m.toLowerCase() === pending.toLowerCase())
        ? [...items, pending]
        : items;
    return list.join(", ");
  }

  async function persistField(field: "major" | "minor", nextItems: string[]) {
    if (props.readonly || !props.user?.uid) return;
    try {
      await update(ref(database, "rush_users/" + props.user.uid), {
        [field]: nextItems.join(", "),
      });
    } catch (err) {
      console.error(`Failed to auto-save ${field}:`, err);
    }
  }

  function addMajorFromInput() {
    const trimmed = majorQuery.trim();
    if (!trimmed) return;
    if (majors.some((m) => m.toLowerCase() === trimmed.toLowerCase())) {
      setMajorQuery("");
      return;
    }
    const next = [...majors, trimmed];
    setMajors(next);
    setMajorQuery("");
    removeRedIfApplicable(majorRef);
    persistField("major", next);
  }

  function removeMajor(index: number) {
    if (props.readonly) return;
    const next = majors.filter((_, i) => i !== index);
    setMajors(next);
    persistField("major", next);
  }

  function addMinorFromInput() {
    const trimmed = minorQuery.trim();
    if (!trimmed) return;
    if (minors.some((m) => m.toLowerCase() === trimmed.toLowerCase())) {
      setMinorQuery("");
      return;
    }
    const next = [...minors, trimmed];
    setMinors(next);
    setMinorQuery("");
    persistField("minor", next);
  }

  function removeMinor(index: number) {
    if (props.readonly) return;
    const next = minors.filter((_, i) => i !== index);
    setMinors(next);
    persistField("minor", next);
  }

  function removeRedIfApplicable(ref: React.MutableRefObject<any>) {
    ref.current.removeAttribute("aria-invalid");
  }

  async function completeSubmission() {
    var skip = false;
    var ps: ProfileType = {
      fullName: "",
      hometown: "",
      gender: "",
      grade: "",
      major: "",
      gpa: "",
      linkedinURL: "",
      techInterest: "",
      whyKTP: "",
      scientificBreakthrough: "",
      brandCompany: "",
      passion: "",
      funFact: "",
      completed_application: true,
    };
    ps.fullName = nameRef.current.value;
    ps.hometown = hometownRef.current.value;
    ps.gender = gender;
    ps.grade = grade;
    ps.major = getListString(majors, majorQuery);
    ps.minor = getListString(minors, minorQuery);
    ps.gpa = gpaRef.current.value.trim();
    ps.linkedinURL = linkedinRef.current.value;
    ps.techInterest = techInterestRef.current.value;
    ps.whyKTP = whyKTPRef.current.value;
    ps.scientificBreakthrough = scientificBreakthroughRef.current.value;
    ps.brandCompany = brandCompanyRef.current.value;
    ps.passion = passionRef.current.value;
    ps.funFact = funFactRef.current.value;
    if (!emailRef.current.value) {
      emailRef.current.setAttribute("aria-invalid", "true");
      skip = true;
      Swal.fire({
        icon: "error",
        text: "An email address is required to submit your application.",
      });
    }
    if (!ps.fullName) {
      nameRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.hometown) {
      hometownRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.major) {
      majorRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.gpa) {
      gpaRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.linkedinURL) {
      linkedinRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.techInterest) {
      techInterestRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (ps.techInterest && ps.techInterest.trim().split(/\s+/).length > 100) {
      techInterestRef.current.setAttribute("aria-invalid", "true");
      skip = true;
      Swal.fire({
        icon: "error",
        text:
          "We appreciate the enthusiasm, but your tech interests can't be more than 100 words!",
      });
    }
    if (!ps.whyKTP) {
      whyKTPRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.scientificBreakthrough) {
      scientificBreakthroughRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.brandCompany) {
      brandCompanyRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.passion) {
      passionRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!ps.funFact) {
      funFactRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (ps.whyKTP && ps.whyKTP.trim().split(/\s+/).length > 250) {
      whyKTPRef.current.setAttribute("aria-invalid", "true");
      skip = true;
      Swal.fire({
        icon: "error",
        text:
          "We appreciate the enthusiasm, but your 'Why KTP?' can't be more than 250 words!",
      });
    }
    if (!resumeAdded) {
      resumeRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!pfpAdded) {
      pfpRef.current.setAttribute("aria-invalid", "true");
      skip = true;
    }
    if (!skip) {
      Swal.fire({
        icon: "warning",
        title: "Are you sure?",
        text:
          "Once you submit, you will not be able to edit your application. You can submit any time before the deadline.",
        showCancelButton: true,
        confirmButtonText: "Yes, I'm ready!",
      }).then(async (res) => {
        if (res.isConfirmed) {
          await update(ref(database, "rush_users/" + props.user.uid), ps);
          Swal.fire({
            icon: "success",
            title: "Rush Application Submitted!",
            text: "Processing profile...",
            timer: 1500,
            timerProgressBar: true,
          }).then(() => {
            window.location.reload();
          }).catch(() => {
            Swal.fire({
              icon: "error",
              title: "Error submitting application",
              text: `Please email ${contactEmail} if this issue persists.`,
            }).then(() => {
              window.location.reload();
            });
          });
        }
      });
    } else {
      //forces update
      await setFailureNotif(false);
      setFailureNotif(true);
    }
  }

  async function saveResponses() {
    if (!props.user?.uid) {
      return;
    }

    const formData = {
      fullName: nameRef.current.value,
      hometown: hometownRef.current.value,
      gender,
      grade,
      major: getListString(majors, majorQuery),
      minor: getListString(minors, minorQuery),
      gpa: gpaRef.current.value,
      linkedinURL: linkedinRef.current.value,
      techInterest: techInterestRef.current.value,
      whyKTP: whyKTPRef.current.value,
      scientificBreakthrough: scientificBreakthroughRef.current.value,
      brandCompany: brandCompanyRef.current.value,
      passion: passionRef.current.value,
      funFact: funFactRef.current.value,
    };

    try {
      await update(ref(database, "rush_users/" + props.user.uid), formData);
      Swal.fire({
        icon: "success",
        title: "Responses Saved!",
        text: "Your application responses have been saved. You can come back to finish anytime.",
        timer: 2000,
        timerProgressBar: true,
      });
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Error saving responses",
        text: `Please try again. If this continues, email ${contactEmail}.`,
      });
    }
  }
  return (
    <>
      <div className={cn("rush-application", props.readonly && "rush-application--readonly")}>
        <div className="mx-auto max-w-7xl py-6 sm:px-6 lg:px-8">
          <div className="space-y-6">
            {!props.readonly && (
              <div className="rush-card bg-white px-4 py-5 shadow-sm sm:rounded-lg sm:p-6">
                <div className="md:grid md:grid-cols-3 md:gap-6">
                  <div className="md:col-span-3">
                    <h1 className="text-lg font-bold text-blue-900">
                      Welcome to KTP's {cycleName} Rush Application!
                    </h1>
                    <p className="mt-3 text-sm text-gray-700">
                      We are Northwestern's premiere pre-professional technical fraternity and offer the best opportunities for students pursuing tech careers. We look forward to getting to know you and potentially welcoming you to our organization.
                    </p>
                    <p className="mt-4 text-sm font-medium text-blue-700">
                      Complete the application below to proceed through our rush process. Contact {contactEmail} with any questions.
                    </p>
                    <p className="mt-3 text-xs text-gray-600"><span className="text-red-600 font-semibold">*</span> indicates required fields</p>
                  </div>
                </div>
              </div>
            )}

            {/* Personal Information */}
            <div className="rush-card bg-white px-4 py-5 shadow-sm sm:rounded-lg sm:p-6">
              <div className="md:grid md:grid-cols-3 md:gap-6">
                <div className="md:col-span-1">
                  <h3 className="text-base font-bold leading-6 text-blue-900">
                    Personal Information
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Details to help us understand your background and interests,
                    as well as identify you during deliberations.
                  </p>
                </div>
                <div className="mt-5 space-y-6 md:col-span-2 md:mt-0">
                  <div className="grid grid-cols-6 gap-6">
                    <div className="col-span-6 sm:col-span-3">
                      <Label htmlFor="full-name">
                        Full name <span className="text-red-600">*</span>
                      </Label>
                      <Input
                        type="text"
                        name="full-name"
                        id="full-name"
                        autoComplete="given-name"
                        ref={nameRef}
                        readOnly={props.readonly}
                        onChange={() => {
                          removeRedIfApplicable(nameRef);
                        }}
                        className="mt-2"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-4">
                      <Label htmlFor="email-address">
                        Email address <span className="text-red-600">*</span>
                      </Label>
                      <Input
                        disabled
                        type="text"
                        name="email-address"
                        id="email-address"
                        ref={emailRef}
                        className="mt-2"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <Label htmlFor="hometown">
                        Hometown <span className="text-red-600">*</span>
                      </Label>
                      <Input
                        type="text"
                        name="hometown"
                        id="hometown"
                        readOnly={props.readonly}
                        ref={hometownRef}
                        onChange={() => {
                          removeRedIfApplicable(hometownRef);
                        }}
                        className="mt-2"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <Label htmlFor="gender">
                        Gender
                      </Label>
                      <Select
                        value={gender}
                        onValueChange={setGender}
                        disabled={props.readonly}
                      >
                        <SelectTrigger id="gender" className="mt-2 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          <SelectGroup>
                            <SelectItem value="Female">Female</SelectItem>
                            <SelectItem value="Male">Male</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-6">
                      <div className="flex items-center gap-1">
                        <Label>
                          Photo <span className="text-red-600">*</span>
                        </Label>
                        <CircleHelpIcon
                          className="size-3 cursor-pointer text-primary"
                          onClick={() => {
                            Swal.fire({
                              icon: "info",
                              title: "Why do we need a profile picture?",
                              text:
                                "We identify applicants after networking night visually.",
                            });
                          }}
                        />
                      </div>
                      <div className="mt-2 flex items-center gap-5">
                        <span className="inline-block h-12 w-12 overflow-hidden rounded-full bg-gray-100">
                          <img
                            className="h-full w-full text-gray-300 object-cover"
                            id="profPicImg"
                            src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTt1ceyneFkZchgkrwN7dZxWNl_C5Dctvc5BzNh_rEzPQ&s"
                            alt="Profile preview"
                            ref={pfpImgRef}
                          />
                        </span>
                        {!props.readonly && (
                          <Button variant="outline" asChild>
                          <label htmlFor="photo-upload" ref={pfpRef}>
                            <span>Upload from device</span>
                            <input
                              onChange={() => {
                                removeRedIfApplicable(pfpRef);
                                var inputElem = document.getElementById(
                                  "photo-upload",
                                );
                                //@ts-ignore
                                if (inputElem.files && inputElem.files[0]) {
                                  //@ts-ignore
                                  const fileName = inputElem.files[0].name;
                                  if (
                                    !(
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".JPEG" ||
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".jpeg" ||
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".png" ||
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".PNG" ||
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".jpg" ||
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".JPG"
                                    )
                                  ) {
                                    Swal.fire({
                                      icon: "error",
                                      title:
                                        "Cover picture uploads must be in jpeg or png format and less than 10 mb in size.",
                                    });
                                  } else {
                                    var reader = new FileReader();

                                    reader.onload = function (e) {
                                      //@ts-ignore
                                      document.getElementById(
                                        "profPicImg",
                                        //@ts-ignore
                                      ).src = e.target.result;
                                    };
                                    //@ts-ignore
                                    reader.readAsDataURL(inputElem.files[0]);
                                    const storageRef = sRef(
                                      storage,
                                      "rush_pfps/" +
                                        props.user.uid +
                                        fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ),
                                    );
                                    //@ts-ignore
                                    uploadBytes(storageRef, inputElem.files[0])
                                      .then((snapshot) => {
                                        console.log("Uploaded bytes");
                                        getDownloadURL(snapshot.ref)
                                          .then((downloadURL) => {
                                            update(
                                              ref(
                                                database,
                                                "rush_users/" + props.user.uid,
                                              ),
                                              {
                                                PfpURL: downloadURL,
                                              },
                                            ).then(() => {
                                              console.log(
                                                "Successfully uploaded profile picture\n",
                                              );
                                              setPfpAdded(true);
                                            });
                                          })
                                          .catch((err) => {
                                            alert(err);
                                          });
                                      })
                                      .catch((err) => {
                                        alert(err);
                                      });
                                  }
                                }
                              }}
                              type="file"
                              id="photo-upload"
                              name="photo-upload"
                              className="sr-only"
                            />
                          </label>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Professional Information */}
            <div className="rush-card bg-white px-4 py-5 shadow-sm sm:rounded-lg sm:p-6">
              <div className="md:grid md:grid-cols-3 md:gap-6">
                <div className="md:col-span-1">
                  <h3 className="text-base font-bold leading-6 text-blue-900">
                    Professional Information
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Details about your professional background and interests.
                  </p>
                </div>
                <div className="mt-5 space-y-6 md:col-span-2 md:mt-0">
                  <div className="grid grid-cols-6 gap-6">
                    <div className="col-span-6 sm:col-span-3">
                      <Label htmlFor="grade">
                        Grade <span className="text-red-600">*</span>
                      </Label>
                      <Select
                        value={grade}
                        onValueChange={setGrade}
                        disabled={props.readonly}
                      >
                        <SelectTrigger id="grade" className="mt-2 w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          <SelectGroup>
                            <SelectItem value="Freshman">Freshman</SelectItem>
                            <SelectItem value="Sophomore">Sophomore</SelectItem>
                            <SelectItem value="Junior">Junior</SelectItem>
                            <SelectItem value="Senior">Senior</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <Label htmlFor="gpa">
                        GPA <span className="text-red-600">*</span>
                      </Label>
                      <Input
                        type="text"
                        name="gpa"
                        id="gpa"
                        placeholder="X.XX"
                        readOnly={props.readonly}
                        ref={gpaRef}
                        onChange={() => {
                          removeRedIfApplicable(gpaRef);
                        }}
                        className="mt-2 max-w-[130px]"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <Label htmlFor="major">
                        Major(s) <span className="text-red-600">*</span>
                      </Label>
                      {!props.readonly && (
                        <Input
                          type="text"
                          name="major"
                          id="major"
                          ref={majorRef}
                          value={majorQuery}
                          placeholder="Type a major, then press Enter"
                          onChange={(e) => {
                            setMajorQuery(e.target.value);
                            removeRedIfApplicable(majorRef);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addMajorFromInput();
                            }
                          }}
                          className="mt-2"
                        />
                      )}
                      {majors.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {majors.map((m, idx) => (
                            <span
                              key={`${m}-${idx}`}
                              className={programTagClassName}
                            >
                              {m}
                              {!props.readonly && (
                                <button
                                  type="button"
                                  onClick={() => removeMajor(idx)}
                                  className="ml-0.5 text-[#5c4a72] hover:text-[#211235]"
                                  aria-label={`Remove ${m}`}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <Label htmlFor="minor">Minor(s)</Label>
                      {!props.readonly && (
                        <Input
                          type="text"
                          name="minor"
                          id="minor"
                          value={minorQuery}
                          placeholder="Type a minor, then press Enter (optional)"
                          onChange={(e) => setMinorQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addMinorFromInput();
                            }
                          }}
                          className="mt-2"
                        />
                      )}
                      {minors.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {minors.map((m, idx) => (
                            <span
                              key={`${m}-${idx}`}
                              className={programTagClassName}
                            >
                              {m}
                              {!props.readonly && (
                                <button
                                  type="button"
                                  onClick={() => removeMinor(idx)}
                                  className="ml-0.5 text-[#5c4a72] hover:text-[#211235]"
                                  aria-label={`Remove ${m}`}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <Label htmlFor={props.readonly ? undefined : "linkedin"}>
                        LinkedIn <span className="text-red-600">*</span>
                      </Label>
                      {props.readonly ? (
                        <SubmittedLinkedIn value={props.userEntry.linkedinURL} />
                      ) : (
                        <InputGroup className="mt-2">
                          <InputGroupAddon>
                            <InputGroupText>linkedin.com/in/</InputGroupText>
                          </InputGroupAddon>
                          <InputGroupInput
                            type="text"
                            name="linkedin"
                            id="linkedin"
                            ref={linkedinRef}
                            onChange={() => {
                              removeRedIfApplicable(linkedinRef);
                            }}
                            placeholder="your-username"
                          />
                        </InputGroup>
                      )}
                    </div>
                    {!props.readonly && (
                      <div className="col-span-6 sm:col-span-3">
                        <Label htmlFor="resume">
                          Resume <span className="text-red-600">*</span>
                        </Label>
                        <div className="mt-2 flex items-center">
                          <Button variant="outline" asChild>
                          <label htmlFor="resume-upload" ref={resumeRef}>
                            <span>Upload from device</span>
                            <input
                              id="resume-upload"
                              name="resume-upload"
                              type="file"
                              className="sr-only"
                              onChange={() => {
                                removeRedIfApplicable(resumeRef);
                                var inputElem = document.getElementById(
                                  "resume-upload",
                                );
                                //@ts-ignore
                                if (inputElem.files && inputElem.files[0]) {
                                  //@ts-ignore
                                  const fileName = inputElem.files[0].name;
                                  if (
                                    !(
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".pdf" ||
                                      fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ) === ".PDF"
                                    )
                                  ) {
                                    Swal.fire({
                                      icon: "error",
                                      title:
                                        "Resume uploads must be in pdf format",
                                    });
                                  } else {
                                    const storageRef = sRef(
                                      storage,
                                      "rush_resumes/" +
                                        props.user.uid +
                                        fileName.substring(
                                          fileName.indexOf("."),
                                          fileName.length,
                                        ),
                                    );

                                    document
                                      .getElementById("resume-name")
                                      .classList.remove("hidden");
                                    document.getElementById(
                                      "resume-name-text",
                                    ).textContent = fileName;
                                    //@ts-ignore
                                    uploadBytes(storageRef, inputElem.files[0])
                                      .then((snapshot) => {
                                        getDownloadURL(snapshot.ref)
                                          .then((downloadURL) => {
                                            update(
                                              ref(
                                                database,
                                                "rush_users/" + props.user.uid,
                                              ),
                                              {
                                                ResumeURL: downloadURL,
                                              },
                                            );
                                            console.log(
                                              "Successfully uploaded resume\n",
                                            );
                                            setResumeAdded(true);
                                          })
                                          .catch((err) => {
                                            alert(err);
                                          });
                                      })
                                      .catch((err) => {
                                        alert(err);
                                      });
                                  }
                                }
                              }}
                            />
                          </label>
                          </Button>
                          <div id="resume-name" className="hidden pl-3 flex">
                            <p
                              className="text-sm font-medium"
                              id="resume-name-text"
                            >
                            </p>
                            <CheckCircle2Icon className="ml-1.5 size-5 shrink-0 text-green-600" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Short Answers */}
            <div className="rush-card bg-white px-4 py-5 shadow-sm sm:rounded-lg sm:p-6">
              <div className="md:grid md:grid-cols-3 md:gap-6">
                <div className="md:col-span-1">
                  <h3 className="text-base font-bold leading-6 text-blue-900">
                    Short Answers
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    These questions will gauge your specific interests, as well
                    as your ability to communicate ideas. These questions are
                    NOT saved if you leave the page.
                  </p>
                </div>
                <div className="mt-5 space-y-6 md:col-span-2 md:mt-0">
                  <div>
                    <Label htmlFor="tech-interest">
                      Briefly describe your tech interest. <span className="text-red-600">*</span>
                    </Label>
                    <div className="mt-2">
                      <Textarea
                        id="tech-interest"
                        name="tech-interest"
                        rows={3}
                        readOnly={props.readonly}
                        ref={techInterestRef}
                        onChange={() => {
                          removeRedIfApplicable(techInterestRef);
                        }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">Max. 100 words</p>
                  </div>
                  <div>
                    <Label htmlFor="scientific-breakthrough">
                      What do you believe has been the most influential scientific/technological breakthrough of the last 100 years and why? <span className="text-red-600">*</span>
                    </Label>
                    <div className="mt-2">
                      <Textarea
                        id="scientific-breakthrough"
                        name="scientific-breakthrough"
                        rows={3}
                        readOnly={props.readonly}
                        ref={scientificBreakthroughRef}
                        onChange={() => {
                          removeRedIfApplicable(scientificBreakthroughRef);
                        }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">Max. 100 words</p>
                  </div>
                  <div>
                    <Label htmlFor="company-resonate">
                      What is a brand or company you resonate with? <span className="text-red-600">*</span>
                    </Label>
                    <div className="mt-2">
                      <Textarea
                        id="company-resonate"
                        name="company-resonate"
                        rows={3}
                        readOnly={props.readonly}
                        ref={brandCompanyRef}
                        onChange={() => {
                          removeRedIfApplicable(brandCompanyRef);
                        }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">Max. 100 words</p>
                  </div>
                  <div>
                    <Label htmlFor="why-ktp">
                      Why do you want to join Kappa Theta Pi? <span className="text-red-600">*</span>
                    </Label>
                    <div className="mt-2">
                      <Textarea
                        id="why-ktp"
                        name="why-ktp"
                        rows={6}
                        readOnly={props.readonly}
                        ref={whyKTPRef}
                        onChange={() => {
                          removeRedIfApplicable(whyKTPRef);
                        }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">Max. 250 words</p>
                  </div>
                  <div>
                    <Label htmlFor="passion-class">
                      What is a passion of yours, unrelated to your major/classes/tech, that you would love to teach a class about? <span className="text-red-600">*</span>
                    </Label>
                    <div className="mt-2">
                      <Textarea
                        id="passion-class"
                        name="passion-class"
                        rows={2}
                        readOnly={props.readonly}
                        ref={passionRef}
                        onChange={() => {
                          removeRedIfApplicable(passionRef);
                        }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">Max. 50 words</p>
                  </div>
                  <div>
                    <Label htmlFor="fun-fact">
                      Tell us a fun fact about yourself. <span className="text-red-600">*</span>
                    </Label>
                    <div className="mt-2">
                      <Textarea
                        id="fun-fact"
                        name="fun-fact"
                        rows={2}
                        readOnly={props.readonly}
                        ref={funFactRef}
                        onChange={() => {
                          removeRedIfApplicable(funFactRef);
                        }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">Max. 50 words</p>
                  </div>
                </div>
              </div>
            </div>

            {!props.readonly && (
              <div className="rush-actions flex justify-end gap-3 px-4 sm:px-0">
                <Button variant="outline" size="lg" onClick={saveResponses}>
                  Save Responses
                </Button>
                <Button size="lg" onClick={completeSubmission}>
                  Submit Application
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
      <FailureNotif shown={showFailureNotif} />
    </>
  );
}
