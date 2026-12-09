import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import CoffeeChatContent from "@portal/CoffeeChatContent";
import CoffeeChatBackground from "@portal/CoffeeChatBackground";
import SocialGroupBackground from "@portal/SocialGroupBackground";
import SpacewalkBackground from "@portal/SpacewalkBackground";
import Congrats from "@portal/Congrats";
import NetworkingNightBackground from "@portal/NetworkingNightBackground";
import GroupInterviewContent from "@portal/GroupInterviewContent";
import IndivInterviewContent from "@portal/IndivInterviewContent";
import Application from "@portal/Application";
import Steps from "@portal/Steps";
import Dropped from "@portal/Dropped";
import { FirebaseContext } from "@framework/FirebaseContext";
import SpaceshipBackground from "@framework/SpaceshipBackground";
import PortalNav from "@framework/PortalNav";
import { ROLE_TABS, useRole } from "@framework/roles";
import { ref, child, get } from "firebase/database";

const fullNav = ROLE_TABS.rushee;
const smallNav = fullNav.slice(0, 1);

export default function PortalContainer(props: { user: any }) {
  const { database } = useContext(FirebaseContext);
  const navigate = useNavigate();
  const role = useRole(props.user);
  const [userDBEntry, setUserDBEntry]: [ProfileType, any] = useState(null);
  const [userStage, setUserStage]: [number, any] = useState(-1);
  const [activeNav, setActiveNav]:[string, any] = useState("rush");
  const [nav, setNav] = useState(smallNav);
  const [dropped, setDropped] = useState(false);
  useEffect(() => {
    if (role && role !== "rushee") navigate("/vote", { replace: true });
  }, [role, navigate]);
  useEffect(() => {
    if (props.user && role === "rushee") {
      get(child(ref(database), "rush_users/" + props.user.uid)).then(
        (snapshot) => {
          const dbEntry = snapshot.val();
          if (dbEntry) {
            if(dbEntry?.dropped) {
              setDropped(true);
            }
            setUserDBEntry(dbEntry);
            if (!dbEntry.completed_application) {
              setUserStage(0);
            } else if (dbEntry.completed_application && !dbEntry.stage) {
              setUserStage(1);
              setNav(fullNav);
            } else {
              setUserStage(dbEntry.stage);
              setNav(fullNav);
            }
          } else {
            // User not found in database, create initial entry
            setUserStage(0);
            setUserDBEntry({});
          }
        }
      ).catch((error) => {
        console.error("Error fetching user data:", error);
        setUserStage(0);
        setUserDBEntry({});
      });
    }
  }, [props.user, database, role]);
  return (
    <>
      <div className="ktp-rush relative flex-1">
        {!dropped && userStage === 1 && activeNav === "rush" ? (
          <NetworkingNightBackground />
        ) : !dropped && userStage === 2 && activeNav === "rush" ? (
          <CoffeeChatBackground />
        ) : !dropped && userStage === 3 && activeNav === "rush" ? (
          <SocialGroupBackground />
        ) : !dropped && userStage === 4 && activeNav === "rush" ? (
          <SpacewalkBackground />
        ) : (
          <SpaceshipBackground variant="page" showShip={!dropped && userStage !== 5} />
        )}
        {userStage !== 5 && userStage !== -1 && !dropped && (
          <PortalNav
            tabs={nav}
            active={activeNav}
            onSelect={setActiveNav}
            pfp={userDBEntry?.PfpURL}
            name={userDBEntry?.fullName}
            email={userDBEntry?.email}
          />
        )}

        <div className={`rush-main relative z-10 py-6 bg-gray-100 ${(userStage === 2 || userStage === 4) && activeNav === "rush" ? "pointer-events-none" : ""}`}>
          <header>
            <div className="hidden mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-gray-900">
                Rush Portal
              </h1>
            </div>
          </header>
          {!dropped && activeNav==="rush" && (
            <main>
              {userStage === -1 && (
                <div className="flex justify-center"><div className="sm:px-6 lg:px-8 h-screen">
                  <h1 className="text-2xl font-bold">Loading...</h1>
                </div></div>
              )}
              <div className="mx-auto max-w-7xl sm:px-6 lg:px-8 mb-2">
                {userStage > 0 && userStage !== 5 && <Steps stage={userStage} />}
              </div>
              {userStage === 0 && <Application user={props.user} userEntry={userDBEntry} readonly={false}/>}
              {userStage === 2 && <CoffeeChatContent userDBEntry={userDBEntry}/>}
              {userStage === 3 && <GroupInterviewContent userDBEntry={userDBEntry}/>}
              {userStage === 4 && <IndivInterviewContent userDBEntry={userDBEntry} />}
              {userStage === 5 && <Congrats/>}
            </main>
          )}
          {!dropped && activeNav==="application" && (
            <Application user={props.user} userEntry={userDBEntry} readonly={true}/>
          )}
        </div>
        {dropped && (<Dropped />)}
      </div>
    </>
  );
}
