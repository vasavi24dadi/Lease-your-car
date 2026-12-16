import React from "react";
import { Link, useNavigate } from "react-router-dom";
import CarForm from "../../components/CarForm";
import { Icon } from "../../components/icons";
import { PageHeader } from "../../components/ui";

export default function AddCar() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fleet"
        title="Add a new car"
        description="Fill in the details renters need to book with confidence."
        actions={
          <Link to="/owner/cars" className="btn-outline">
            <Icon name="chevronLeft" className="h-4 w-4" /> Back to my cars
          </Link>
        }
      />
      <CarForm onSaved={() => navigate("/owner/cars", { replace: true })} />
    </div>
  );
}
