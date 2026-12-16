import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import API, { getErrorMessage } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import CarForm from "../../components/CarForm";
import { Icon } from "../../components/icons";
import { Alert, Button, PageHeader, Skeleton } from "../../components/ui";

export default function EditCar() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [car, setCar] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notMine, setNotMine] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    setNotMine(false);
    try {
      const res = await API.get(`/cars/${id}`);
      if (Number(res.data.owner_id) !== Number(user?.id)) {
        setNotMine(true);
      } else {
        setCar(res.data);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Could not load this car"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fleet"
        title={car ? `Edit ${car.car_name}` : "Edit car"}
        description="Update details, pricing and photos. Changes go live immediately."
        actions={
          <Link to="/owner/cars" className="btn-outline">
            <Icon name="chevronLeft" className="h-4 w-4" /> Back to my cars
          </Link>
        }
      />

      {loading ? (
        <div className="space-y-5">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : notMine ? (
        <Alert tone="error" title="Not your listing">
          You can only edit cars that belong to your account.{" "}
          <Link to="/owner/cars" className="font-semibold underline">
            Back to my cars
          </Link>
        </Alert>
      ) : error ? (
        <Alert
          tone="error"
          title="Could not load this car"
          action={
            <Button size="sm" variant="outline" onClick={load}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      ) : car ? (
        <CarForm car={car} onSaved={() => navigate("/owner/cars", { replace: true })} />
      ) : null}
    </div>
  );
}
