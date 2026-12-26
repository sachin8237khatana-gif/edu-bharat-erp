import { type ComponentType, useEffect, useState } from "react";
import { Waiting } from "./bits";
import { tr } from "./words";

/**
 * Each desk is its own file, fetched when it is opened. The first screen then does not wait for the thirty others.
 * warmDesks() fetches the rest quietly once the first screen is up, so opening a desk later is instant.
 *
 * React's own lazy() holds a desk back for 0.3 seconds even when its file is already here, so this does without it.
 */
const all: (() => Promise<unknown>)[] = [];

function later<P extends object>(load: () => Promise<ComponentType<P>>, quiet = false) {
  let Desk: ComponentType<P> | null = null;
  const bring = async () => { Desk ??= await load(); };
  // A phone changing towers loses one request in many. Ask once more before giving up.
  const again = () => bring().catch(async (reason: unknown) => { await new Promise((next) => setTimeout(next, 600)); return bring().catch(() => { throw reason; }); });
  all.push(bring);
  return function Later(props: P) {
    const [failed, setFailed] = useState<unknown>(null);
    const [, show] = useState(false);
    useEffect(() => {
      if (Desk) return;
      let here = true;
      again().then(() => { if (here) show(true); }, (reason: unknown) => { if (here) setFailed(reason ?? new Error("")); });
      return () => { here = false; };
    }, []);
    if (failed) throw failed;
    if (Desk) return <Desk {...props} />;
    return quiet ? null : <Waiting label={tr("Opening…")} />;
  };
}

let warmed = false;
export async function warmDesks() {
  if (warmed || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  warmed = true;
  for (const load of all) await load().catch(() => undefined);
}

export const DoubtsDesk = later(() => import("./classwork").then((file) => file.DoubtsDesk));
export const SyllabusDesk = later(() => import("./classwork").then((file) => file.SyllabusDesk));
export const ChildSheet = later(() => import("./insight").then((file) => file.ChildSheet), true);
export const FamilyCards = later(() => import("./insight").then((file) => file.FamilyCards), true);
export const InsightDesk = later(() => import("./insight").then((file) => file.InsightDesk));
export const ScanDesk = later(() => import("./scan-desk").then((file) => file.ScanDesk));
export const SocialDesk = later(() => import("./social").then((file) => file.SocialDesk));
export const SocialOwnerDesk = later(() => import("./social").then((file) => file.SocialOwnerDesk));
export const SubjectsDesk = later(() => import("./subjects").then((file) => file.SubjectsDesk));
export const AdmissionsDesk = later(() => import("./admissions").then((file) => file.AdmissionsDesk));
export const CertificatesDesk = later(() => import("./certificates").then((file) => file.CertificatesDesk));
export const WaOwnerDesk = later(() => import("./whatsapp-desk").then((file) => file.WaOwnerDesk));
export const WaParentSwitch = later(() => import("./whatsapp-desk").then((file) => file.WaParentSwitch), true);
export const WaSchoolDesk = later(() => import("./whatsapp-desk").then((file) => file.WaSchoolDesk));
export const AiSettings = later(() => import("./tools").then((file) => file.AiSettings));
export const AllPresent = later(() => import("./tools").then((file) => file.AllPresent), true);
export const AttendanceExtra = later(() => import("./tools").then((file) => file.AttendanceExtra), true);
export const DataDesk = later(() => import("./tools").then((file) => file.DataDesk));
export const PaperVault = later(() => import("./tools").then((file) => file.PaperVault));
export const PhoneAlerts = later(() => import("./tools").then((file) => file.PhoneAlerts), true);
export const PrintCenter = later(() => import("./tools").then((file) => file.PrintCenter));
export const SchoolPapers = later(() => import("./tools").then((file) => file.SchoolPapers));
export const CampusAsk = later(() => import("./intelligence").then((file) => file.CampusAsk));
export const DistrictPulse = later(() => import("./intelligence").then((file) => file.DistrictPulse));
export const AdminCatalog = later(() => import("./catalog").then((file) => file.AdminCatalog));
export const ClassBooks = later(() => import("./catalog").then((file) => file.ClassBooks));
export const AdvanceDesk = later(() => import("./advance").then((file) => file.AdvanceDesk));
export const ShelfDesk = later(() => import("./shelf").then((file) => file.ShelfDesk));
export const DailyDesk = later(() => import("./daily").then((file) => file.DailyDesk));
export const OfficeNotices = later(() => import("./office-notices").then((file) => file.OfficeNotices), true);
export const MoreDesk = later(() => import("./more").then((file) => file.MoreDesk));
export const AbsenceDesk = later(() => import("./principal").then((file) => file.AbsenceDesk));
export const BatchDesk = later(() => import("./principal").then((file) => file.BatchDesk));
export const PrincipalHome = later(() => import("./principal").then((file) => file.PrincipalHome));
export const SessionDesk = later(() => import("./principal").then((file) => file.SessionDesk));
export const ExamsDesk = later(() => import("./class-desk").then((file) => file.ExamsDesk));
export const LeaveDesk = later(() => import("./class-desk").then((file) => file.LeaveDesk));
export const LiveDesk = later(() => import("./class-desk").then((file) => file.LiveDesk));
export const PaperDesk = later(() => import("./class-desk").then((file) => file.PaperDesk));
export const PhotosDesk = later(() => import("./class-desk").then((file) => file.PhotosDesk));
export const CardsDesk = later(() => import("./gov").then((file) => file.CardsDesk));
export const GovDesk = later(() => import("./gov").then((file) => file.GovDesk));
export const AiControl = later(() => import("./control").then((file) => file.AiControl));
export const SchoolControls = later(() => import("./control").then((file) => file.SchoolControls));
export const ServiceKeys = later(() => import("./control").then((file) => file.ServiceKeys));
export const FeesDesk = later(() => import("./money").then((file) => file.FeesDesk));
export const ParentFees = later(() => import("./money").then((file) => file.ParentFees));
export const PlayDesk = later(() => import("./kids").then((file) => file.PlayDesk));
export const FamilyChat = later(() => import("./inbox").then((file) => file.FamilyChat));
export const InboxDesk = later(() => import("./inbox").then((file) => file.InboxDesk));
export const LoginCodes = later(() => import("./codes").then((file) => file.LoginCodes));
export const ClassLessons = later(() => import("./lessons").then((file) => file.ClassLessons));
export const LessonDesk = later(() => import("./lessons").then((file) => file.LessonDesk));
export const OmrDesk = later(() => import("./omr-desk").then((file) => file.OmrDesk));
export const PosterDesk = later(() => import("./posters").then((file) => file.PosterDesk));
export const SiteDesk = later(() => import("./site-desk").then((file) => file.SiteDesk));
export const FrontDesk = later(() => import("./front-desk").then((file) => file.FrontDesk));
export const MarksDesk = later(() => import("./marks").then((file) => file.MarksDesk));
export const ReportsDesk = later(() => import("./reports").then((file) => file.ReportsDesk));
export const StaffDesk = later(() => import("./staff").then((file) => file.StaffDesk));
export const StoresDesk = later(() => import("./stores").then((file) => file.StoresDesk));
export const MyWork = later(() => import("./timetable").then((file) => file.MyWork));
export const TimetableDesk = later(() => import("./timetable").then((file) => file.TimetableDesk));
export const WeekDesk = later(() => import("./timetable").then((file) => file.WeekDesk));
