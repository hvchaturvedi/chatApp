import React, { useState, useContext, useEffect } from "react";
import { UserContext } from "../context/user.context";
import axios from "../config/axios";
import { useNavigate } from "react-router-dom";

const Home = () => {
  const { user } = useContext(UserContext);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projects, setProjects] = useState([]);

  const navigate = useNavigate();

  function createProject(e) {
    e.preventDefault();
    axios
      .post("/projects/create", { name: projectName })
      .then(() => {
        setIsModalOpen(false);
        setProjectName("");
        fetchProjects();
      })
      .catch((error) => {
        console.log(error);
      });
  }

  const fetchProjects = () => {
    axios
      .get("/projects/all")
      .then((res) => {
        setProjects(res.data.projects);
      })
      .catch((err) => console.log(err));
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-850 border-r border-gray-700 flex flex-col p-4">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-xl font-bold">Projects</h1>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-600 px-2 py-1 rounded-lg hover:bg-blue-700"
          >
            +
          </button>
        </div>

        {/* Project list */}
        <div className="space-y-2 overflow-y-auto">
          {projects.map((project) => (
            <div
              key={project._id}
              onClick={() => navigate(`/project`, { state: { project } })}
              className="p-3 rounded-lg bg-gray-800 hover:bg-gray-700 cursor-pointer transition"
            >
              <h2 className="font-semibold">{project.name}</h2>
              <p className="text-xs text-gray-400">
                👥 {project.users.length} collaborators
              </p>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center text-center">
        <h2 className="text-3xl font-bold mb-2">Welcome, {user?.email}</h2>
        <p className="text-gray-400">
          Select a project from the sidebar or create a new one to start
          chatting.
        </p>
      </main>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black bg-opacity-60">
          <div className="bg-gray-900 p-6 rounded-xl shadow-lg w-full max-w-sm border border-gray-700">
            <h2 className="text-xl font-semibold mb-4">Create New Project</h2>
            <form onSubmit={createProject} className="space-y-4">
              <input
                type="text"
                placeholder="Project name"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full border border-gray-600 bg-gray-800 text-white p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-gray-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
